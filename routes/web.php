<?php

use App\Http\Controllers\JournalController;
use Illuminate\Support\Facades\Route;

Route::view('/', 'app');
Route::prefix('api')->controller(JournalController::class)->group(function () {
    Route::get('/session', 'session');
    Route::get('/data', 'data');
    Route::post('/setup', 'setup')->middleware('throttle:5,15');
    Route::post('/login', 'login')->middleware('throttle:8,15');
    Route::post('/logout', 'logout');
    Route::middleware('auth')->group(function () {
        Route::put('/settings', 'settings');
        Route::post('/upload', 'upload');
        Route::post('/{collection}', 'store')->whereIn('collection', ['memories', 'schedules']);
        Route::put('/{collection}/{id}', 'update')->whereIn('collection', ['memories', 'schedules']);
        Route::delete('/{collection}/{id}', 'destroy')->whereIn('collection', ['memories', 'schedules']);
    });
});
