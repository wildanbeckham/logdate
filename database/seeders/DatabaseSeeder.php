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
        if (!User::exists() && config('auth.owner.username') && config('auth.owner.password')) {
            $owner = Validator::make(config('auth.owner'), [
                'username' => 'required|string|min:3|max:80',
                'password' => 'required|string|min:8|max:128',
            ])->validate();
            User::create(['id' => 1, ...$owner]);
        }
    }
}
