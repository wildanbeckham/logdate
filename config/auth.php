<?php

return [
    'owner' => ['name' => env('OWNER_NAME'), 'username' => env('OWNER_USERNAME'), 'password' => env('OWNER_PASSWORD')],
    'partner' => ['name' => env('PARTNER_NAME'), 'username' => env('PARTNER_USERNAME'), 'password' => env('PARTNER_PASSWORD')],
    'defaults' => ['guard' => 'web', 'passwords' => 'users'],
    'guards' => ['web' => ['driver' => 'session', 'provider' => 'users']],
    'providers' => ['users' => ['driver' => 'eloquent', 'model' => App\Models\User::class]],
];
