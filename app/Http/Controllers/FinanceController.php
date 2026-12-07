<?php

namespace App\Http\Controllers;

use App\Models\{BudgetPlan, Transaction, User};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Auth, DB, Hash, Storage};
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class FinanceController
{
    private const MAX_AMOUNT = 999999999999; // Rp 999 miliar
    private const MAX_FILES = 5;
    private const FILE_MIMES = 'image/jpeg,image/png,image/gif,image/webp,application/pdf';

    public function data()
    {
        return response()->json([
            'users' => User::orderBy('id')->get()->map->profile(),
            'budgets' => BudgetPlan::orderBy('month')->get(),
            'transactions' => Transaction::orderByDesc('date')->orderByDesc('created_at')->get(),
        ])->header('Cache-Control', 'no-store');
    }

    /* ---------- Akun pasangan ---------- */

    public function createPartner(Request $request)
    {
        $values = $request->validate([
            'name' => 'required|string|max:80',
            'username' => 'required|string|min:3|max:80|unique:users,username',
            'password' => 'required|string|min:8|max:128',
        ]);
        abort_if(User::count() >= User::MAX_ACCOUNTS, 409, 'Akun pasangan sudah dibuat.');
        // The fixed key makes a racing second request fail instead of creating a third account.
        $user = DB::transaction(fn () => User::create(['id' => 2, ...$values]));
        return response()->json($user->profile(), 201);
    }

    public function updateAccount(Request $request)
    {
        $user = $request->user();
        $values = $request->validate([
            'name' => 'required|string|max:80',
            'username' => ['required', 'string', 'min:3', 'max:80', Rule::unique('users', 'username')->ignore($user->id)],
            'current_password' => 'nullable|required_with:password|string|max:128',
            'password' => 'nullable|string|min:8|max:128',
        ]);
        if (!empty($values['password']) && !Hash::check($values['current_password'], $user->password)) {
            throw ValidationException::withMessages(['current_password' => 'Kata sandi lama belum cocok.']);
        }
        $user->fill(['name' => $values['name'], 'username' => $values['username']]);
        if (!empty($values['password'])) $user->password = $values['password'];
        $user->save();
        return response()->json($user->profile());
    }

    /* ---------- Perhitungan rumah tangga ---------- */

    public function saveBudget(Request $request, string $month)
    {
        $this->assertMonth($month);
        $amount = ['required', 'integer', 'min:0', 'max:'.self::MAX_AMOUNT];
        $values = $request->validate([
            'incomes' => 'present|array|max:20',
            'incomes.*' => 'array:id,label,amount,user_id',
            'incomes.*.id' => 'required|string|max:40',
            'incomes.*.label' => 'required|string|max:80',
            'incomes.*.amount' => $amount,
            'incomes.*.user_id' => 'nullable|integer|exists:users,id',
            'allocations' => 'present|array|max:40',
            'allocations.*' => 'array:id,name,amount,items',
            'allocations.*.id' => 'required|string|max:40',
            'allocations.*.name' => 'required|string|max:80',
            'allocations.*.amount' => $amount,
            'allocations.*.items' => 'present|array|max:40',
            'allocations.*.items.*' => 'array:id,name,amount',
            'allocations.*.items.*.id' => 'required|string|max:40',
            'allocations.*.items.*.name' => 'required|string|max:80',
            'allocations.*.items.*.amount' => $amount,
        ], [
            'incomes.*.label.required' => 'Setiap pemasukan perlu nama.',
            'allocations.*.name.required' => 'Setiap pos pembagian perlu nama.',
            'allocations.*.items.*.name.required' => 'Setiap rincian perlu nama.',
        ]);
        $plan = BudgetPlan::updateOrCreate(['month' => $month], [...$values, 'updated_by' => Auth::id()]);
        return response()->json($plan);
    }

    public function deleteBudget(string $month)
    {
        $this->assertMonth($month);
        BudgetPlan::where('month', $month)->firstOrFail()->delete();
        return response()->json(['ok' => true]);
    }

    private function assertMonth(string $month): void
    {
        abort_unless(preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $month), 404);
    }

    /* ---------- Catatan keuangan ---------- */

    public function storeTransaction(Request $request)
    {
        $values = $this->transactionValues($request, 0);
        $stored = $this->storeFiles($request);
        try {
            $transaction = Transaction::create([...$values, 'attachments' => $stored, 'user_id' => Auth::id(), 'updated_by' => Auth::id()]);
        } catch (\Throwable $error) {
            Storage::disk('finance')->delete(array_column($stored, 'path'));
            throw $error;
        }
        return response()->json($transaction, 201);
    }

    // POST rather than PUT: PHP only parses multipart file uploads on POST.
    public function updateTransaction(Request $request, string $id)
    {
        $transaction = Transaction::findOrFail($id);
        $request->validate(['keep' => 'nullable|array', 'keep.*' => 'string|max:40']);
        $keep = $request->input('keep', []);
        $kept = array_values(array_filter($transaction->attachments, fn ($file) => in_array($file['id'], $keep, true)));
        $removed = array_values(array_filter($transaction->attachments, fn ($file) => !in_array($file['id'], $keep, true)));
        $values = $this->transactionValues($request, count($kept));
        $stored = $this->storeFiles($request);
        try {
            $transaction->update([...$values, 'attachments' => [...$kept, ...$stored], 'updated_by' => Auth::id()]);
        } catch (\Throwable $error) {
            Storage::disk('finance')->delete(array_column($stored, 'path'));
            throw $error;
        }
        Storage::disk('finance')->delete(array_column($removed, 'path'));
        return response()->json($transaction->fresh());
    }

    public function destroyTransaction(string $id)
    {
        $transaction = Transaction::findOrFail($id);
        $transaction->delete();
        Storage::disk('finance')->delete(array_column($transaction->attachments, 'path'));
        return response()->json(['ok' => true]);
    }

    public function file(string $id, string $fileId)
    {
        $file = collect(Transaction::findOrFail($id)->attachments)->firstWhere('id', $fileId);
        abort_unless($file && Storage::disk('finance')->exists($file['path']), 404);
        $disposition = str_starts_with($file['mime'], 'image/') || $file['mime'] === 'application/pdf' ? 'inline' : 'attachment';
        return Storage::disk('finance')->response($file['path'], $file['name'], [
            'Content-Type' => $file['mime'], 'Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff',
        ], $disposition);
    }

    private function transactionValues(Request $request, int $keptFiles): array
    {
        $values = $request->validate([
            'type' => ['required', Rule::in(['income', 'expense'])],
            'title' => 'required|string|max:120',
            'amount' => 'required|integer|min:1|max:'.self::MAX_AMOUNT,
            'date' => 'required|date_format:Y-m-d',
            'category' => 'required|string|max:60',
            'notes' => 'nullable|string|max:3000',
            'files' => 'nullable|array|max:'.(self::MAX_FILES - $keptFiles),
            'files.*' => 'file|mimetypes:'.self::FILE_MIMES.'|max:10240',
        ], [
            'files.max' => 'Maksimal '.self::MAX_FILES.' file untuk satu catatan.',
            'files.*.mimetypes' => 'File harus berupa foto (JPG, PNG, GIF, WebP) atau PDF.',
            'files.*.max' => 'Setiap file maksimal 10 MB.',
        ]);
        unset($values['files']);
        $values['notes'] = $values['notes'] ?? '';
        return $values;
    }

    private function storeFiles(Request $request): array
    {
        $stored = [];
        try {
            foreach ($request->file('files', []) as $file) {
                $path = $file->store('finance', 'finance');
                $stored[] = [
                    'id' => (string) Str::uuid(), 'path' => $path,
                    'name' => mb_substr($file->getClientOriginalName(), 0, 255), 'mime' => $file->getMimeType(), 'size' => $file->getSize(),
                    'user_id' => Auth::id(), 'uploaded_at' => now()->toIso8601String(),
                ];
            }
        } catch (\Throwable $error) {
            Storage::disk('finance')->delete(array_column($stored, 'path'));
            throw $error;
        }
        return $stored;
    }
}
