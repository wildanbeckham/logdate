<?php

namespace App\Http\Controllers;

use App\Models\{Memory, Schedule, Setting, User};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Auth, DB, Storage};
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class JournalController
{
    public function session(Request $request)
    {
        return response()->json(['authenticated' => Auth::check(), 'needsSetup' => !User::exists(), 'user' => Auth::user()?->profile(), 'csrf' => csrf_token()])->header('Cache-Control', 'no-store');
    }

    public function setup(Request $request)
    {
        abort_if(User::exists(), 409, 'Akun sudah dibuat. Silakan masuk.');
        $values = $request->validate(['name' => 'nullable|string|max:80', 'username' => 'required|string|min:3|max:80', 'password' => 'required|string|min:8|max:128']);
        // A fixed primary key also prevents concurrent requests creating a second owner.
        $user = DB::transaction(fn () => User::create(['id' => 1, ...$values]));
        Auth::login($user);
        $request->session()->regenerate();
        return response()->json(['ok' => true, 'user' => $user->profile(), 'csrf' => csrf_token()]);
    }

    public function login(Request $request)
    {
        $credentials = $request->validate(['username' => 'required|string|max:80', 'password' => 'required|string|max:128']);
        if (!Auth::attempt($credentials)) throw ValidationException::withMessages(['username' => 'Nama pengguna atau kata sandi belum cocok.']);
        $request->session()->regenerate();
        return response()->json(['ok' => true, 'user' => Auth::user()->profile(), 'csrf' => csrf_token()]);
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        return response()->json(['ok' => true, 'csrf' => csrf_token()]);
    }

    public function data()
    {
        return response()->json([
            'settings' => Setting::firstOrFail()->only(['names', 'anniversary', 'tagline', 'about']),
            'memories' => Memory::orderByDesc('date')->get(),
            'schedules' => Schedule::orderBy('date')->orderBy('time')->get(),
        ])->header('Cache-Control', 'no-store');
    }

    public function settings(Request $request)
    {
        $values = $request->validate(['names' => 'required|string|max:80', 'anniversary' => 'required|date_format:Y-m-d', 'tagline' => 'required|string|max:200', 'about' => 'required|string|max:3000']);
        $setting = Setting::firstOrFail();
        $setting->update($values);
        return $setting;
    }

    private function model(string $collection): string
    {
        return $collection === 'memories' ? Memory::class : Schedule::class;
    }

    private function values(Request $request, string $collection): array
    {
        $rules = ['title' => 'required|string|max:120', 'location' => 'required|string|max:180', 'date' => 'required|date_format:Y-m-d'];
        if ($collection === 'memories') {
            $rules += [
                'category' => ['required', Rule::in(['Petualangan', 'Pantai', 'Kuliner', 'Quality Time', 'Momen Spesial'])],
                'story' => 'nullable|string|max:10000',
                'media' => 'required|array|min:1|max:12',
                'media.*' => 'required|array:url,type,name',
                'media.*.type' => ['required', Rule::in(['image', 'video'])],
                'media.*.name' => 'required|string|max:255',
                'media.*.url' => ['required', 'string', 'max:1000', function ($attribute, $value, $fail) {
                    $prefix = rtrim(Storage::disk('public')->url(''), '/').'/';
                    $path = str_starts_with($value, $prefix) ? substr($value, strlen($prefix)) : '';
                    if (!preg_match('~^memories/[a-zA-Z0-9]+\.(jpg|jpeg|png|gif|webp|mp4|webm)$~', $path) || !Storage::disk('public')->exists($path)) {
                        $fail('Media tidak valid. Unggah foto atau video melalui tombol yang tersedia.');
                    }
                }],
            ];
        } else {
            $rules += ['category' => ['required', Rule::in(['Quality Time', 'Outdoor', 'Kuliner', 'Petualangan', 'Momen Spesial'])], 'time' => 'required|date_format:H:i', 'notes' => 'nullable|string|max:3000', 'completed' => 'required|boolean'];
        }
        $values = $request->validate($rules);
        $key = $collection === 'memories' ? 'story' : 'notes';
        $values[$key] = $values[$key] ?? '';
        return $values;
    }

    public function store(Request $request, string $collection)
    {
        return response()->json($this->model($collection)::create($this->values($request, $collection)), 201);
    }

    public function update(Request $request, string $collection, string $id)
    {
        $item = $this->model($collection)::findOrFail($id);
        $item->update($this->values($request, $collection));
        return $item;
    }

    public function destroy(string $collection, string $id)
    {
        $this->model($collection)::findOrFail($id)->delete();
        return response()->json(['ok' => true]);
    }

    public function upload(Request $request)
    {
        $request->validate(['files' => 'required|array|min:1|max:12', 'files.*' => 'required|file|mimetypes:image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm|max:61440']);
        $media = [];
        $paths = [];
        try {
            foreach ($request->file('files') as $file) {
                $path = $file->store('memories', 'public');
                $paths[] = $path;
                $media[] = ['url' => Storage::disk('public')->url($path), 'type' => str_starts_with($file->getMimeType(), 'video/') ? 'video' : 'image', 'name' => mb_substr($file->getClientOriginalName(), 0, 255)];
            }
        } catch (\Throwable $error) {
            Storage::disk('public')->delete($paths);
            throw $error;
        }
        return response()->json($media, 201);
    }
}
