<?php

use App\Http\Controllers\Api\CalendarController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\GoogleCalendarController;
use App\Http\Controllers\Api\JournalAttachmentController;
use App\Http\Controllers\Api\JournalController;
use App\Http\Controllers\Api\RecapExportController;
use App\Http\Controllers\Api\TagController;
use App\Http\Controllers\Api\TaskController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index']);
    Route::get('/recaps/export', [RecapExportController::class, 'export']);
    Route::get('/calendar', [CalendarController::class, 'index']);

    Route::apiResource('tasks', TaskController::class);

    // Jurnal Harian
    Route::get('/journals', [JournalController::class, 'index']);
    Route::post('/journals', [JournalController::class, 'store']);
    Route::get('/journals/{id}', [JournalController::class, 'show']);
    Route::match(['put', 'post'], '/journals/{id}', [JournalController::class, 'update']);
    Route::delete('/journals/{id}', [JournalController::class, 'destroy']);

    // Lampiran & Tag
    Route::delete('/journal-attachments/{id}', [JournalAttachmentController::class, 'destroy']);
    Route::apiResource('tags', TagController::class);

    // Google Calendar Integration
    Route::get('/google/status', [GoogleCalendarController::class, 'status']);
    Route::get('/google/auth', [GoogleCalendarController::class, 'auth']);
    Route::get('/google/callback', [GoogleCalendarController::class, 'callback']);
    Route::post('/google/disconnect', [GoogleCalendarController::class, 'disconnect']);
    Route::post('/google/sync-all', [GoogleCalendarController::class, 'syncAll']);
});