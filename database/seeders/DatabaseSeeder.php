<?php

namespace Database\Seeders;

use App\Models\{Setting, User};
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Validator;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        Setting::firstOrCreate(['id' => 1], [
            'names' => 'Febi Herlina Wati & Wildan Beckham Surtanik',
            'anniversary' => '2026-06-28',
            'tagline' => 'Hal-hal sederhana, terasa istimewa kalau bersamamu.',
            'about' => 'Ini ruang kecil untuk cerita dan kenangan kita berdua.',
        ]);
        // Accounts are only created when missing; existing passwords are never replaced.
        $this->account(1, config('auth.owner'));
        if (User::whereKey(1)->exists()) $this->account(2, config('auth.partner'));
    }

    private function account(int $id, array $values): void
    {
        if (User::whereKey($id)->exists() || empty($values['username']) || empty($values['password'])) return;
        $values = Validator::make($values, [
            'name' => 'nullable|string|max:80',
            'username' => 'required|string|min:3|max:80|unique:users,username',
            'password' => 'required|string|min:8|max:128',
        ])->validate();
        User::create(['id' => $id, ...$values]);
    }
}
