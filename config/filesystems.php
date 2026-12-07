<?php

return [
    'default' => env('FILESYSTEM_DISK', 'public'),
    'disks' => [
        'local' => ['driver' => 'local', 'root' => storage_path('app/private'), 'throw' => true],
        'public' => env('MEDIA_STORAGE', 'local') === 'supabase' ? [
            'driver' => 's3', 'key' => env('SUPABASE_S3_ACCESS_KEY_ID'),
            'secret' => env('SUPABASE_S3_SECRET_ACCESS_KEY'),
            'region' => env('SUPABASE_S3_REGION'),
            'bucket' => env('SUPABASE_STORAGE_BUCKET', 'memories'),
            'endpoint' => env('SUPABASE_S3_ENDPOINT'),
            'url' => env('SUPABASE_STORAGE_PUBLIC_URL'),
            'use_path_style_endpoint' => true, 'throw' => true,
        ] : ['driver' => 'local', 'root' => storage_path('app/public'), 'url' => '/storage', 'visibility' => 'public', 'throw' => true],
        // Receipts and finance documents: never linked publicly, only streamed to signed-in partners.
        'finance' => env('MEDIA_STORAGE', 'local') === 'supabase' ? [
            'driver' => 's3', 'key' => env('SUPABASE_S3_ACCESS_KEY_ID'),
            'secret' => env('SUPABASE_S3_SECRET_ACCESS_KEY'),
            'region' => env('SUPABASE_S3_REGION'),
            'bucket' => env('SUPABASE_FINANCE_BUCKET', env('SUPABASE_STORAGE_BUCKET', 'memories')),
            'endpoint' => env('SUPABASE_S3_ENDPOINT'),
            'use_path_style_endpoint' => true, 'throw' => true,
        ] : ['driver' => 'local', 'root' => storage_path('app/private/finance'), 'throw' => true],
    ],
    'links' => [public_path('storage') => storage_path('app/public')],
];
