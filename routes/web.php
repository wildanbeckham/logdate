<?php

use App\Http\Controllers\{FinanceController, JournalController};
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
// Finance data is private: every route needs one of the two partner accounts.
Route::prefix('api')->middleware('auth')->controller(FinanceController::class)->group(function () {
    Route::get('/finance', 'data');
    Route::post('/accounts', 'createPartner')->middleware('throttle:5,15');
    Route::put('/account', 'updateAccount')->middleware('throttle:10,15');
    Route::put('/budgets/{month}', 'saveBudget');
    Route::delete('/budgets/{month}', 'deleteBudget');
    Route::post('/transactions', 'storeTransaction');
    Route::post('/transactions/{id}', 'updateTransaction');
    Route::delete('/transactions/{id}', 'destroyTransaction');
    Route::get('/transactions/{id}/files/{fileId}', 'file');
});
