<?php

use App\Http\Controllers\Api\CalendarController;
use App\Http\Controllers\Api\DashboardController;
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
    Route::get('/tags', [TagController::class, 'index']);
    Route::post('/tags', [TagController::class, 'store']);
});


