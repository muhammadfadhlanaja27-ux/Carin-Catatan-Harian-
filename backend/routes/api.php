<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CalendarController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ExportController;
use App\Http\Controllers\Api\GoogleCalendarController;
use App\Http\Controllers\Api\JournalAttachmentController;
use App\Http\Controllers\Api\JournalController;
use App\Http\Controllers\Api\NotificationPreferenceController;
use App\Http\Controllers\Api\PushController;
use App\Http\Controllers\Api\RecapExportController;
use App\Http\Controllers\Api\SubtaskController;
use App\Http\Controllers\Api\TagController;
use App\Http\Controllers\Api\TaskActivityController;
use App\Http\Controllers\Api\TaskController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/auth/google/redirect', [AuthController::class, 'redirect'])->middleware('web');
    Route::get('/auth/google/callback', [AuthController::class, 'callback'])->middleware('web');
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('web');
    Route::post('/auth/register', [AuthController::class, 'register'])->middleware('web');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::post('/auth/password', [AuthController::class, 'setPassword'])->middleware('throttle:6,1');
        Route::delete('/auth/account', [AuthController::class, 'deleteAccount'])->middleware('throttle:3,1');

        Route::get('/dashboard', [DashboardController::class, 'index']);
        Route::get('/recaps/export', [RecapExportController::class, 'export']);
        Route::get('/auth/export', [ExportController::class, 'export'])->middleware('throttle:5,1');
        Route::get('/calendar', [CalendarController::class, 'index']);
        Route::post('/calendar/red-dates/toggle', [CalendarController::class, 'toggleRedDate']);

        Route::apiResource('tasks', TaskController::class);
        Route::get('/tasks/{task}/instances', [TaskController::class, 'instances']);
        Route::post('/tasks/{task}/generate-instances', [TaskController::class, 'generateInstances']);

        Route::prefix('tasks/{task}/subtasks')->group(function () {
            Route::get('/', [SubtaskController::class, 'index']);
            Route::post('/', [SubtaskController::class, 'store']);
            Route::put('/{subtask}', [SubtaskController::class, 'update']);
            Route::post('/{subtask}/toggle', [SubtaskController::class, 'toggle']);
            Route::delete('/{subtask}', [SubtaskController::class, 'destroy']);
            Route::post('/reorder', [SubtaskController::class, 'reorder']);
        });

        Route::prefix('tasks/{task}/activities')->group(function () {
            Route::get('/', [TaskActivityController::class, 'index']);
            Route::post('/', [TaskActivityController::class, 'store']);
            Route::delete('/{activity}', [TaskActivityController::class, 'destroy']);
        });

        Route::get('/journals', [JournalController::class, 'index']);
        Route::post('/journals', [JournalController::class, 'store']);
        Route::get('/journals/{id}', [JournalController::class, 'show']);
        Route::match(['put', 'post'], '/journals/{id}', [JournalController::class, 'update']);
        Route::delete('/journals/{id}', [JournalController::class, 'destroy']);

        Route::get('/task-attachments/{id}/file', [JournalAttachmentController::class, 'file']);
        Route::get('/journal-attachments/{id}/file', [JournalAttachmentController::class, 'file']);
        Route::delete('/journal-attachments/{id}', [JournalAttachmentController::class, 'destroy']);
        Route::apiResource('tags', TagController::class)->except(['show']);

        Route::get('/google/status', [GoogleCalendarController::class, 'status']);
        Route::post('/google/disconnect', [GoogleCalendarController::class, 'disconnect']);
        Route::post('/google/sync-all', [GoogleCalendarController::class, 'syncAll']);

        Route::get('/push/public-key', [PushController::class, 'publicKey']);
        Route::post('/push/subscribe', [PushController::class, 'subscribe']);
        Route::post('/push/unsubscribe', [PushController::class, 'unsubscribe']);
        Route::post('/push/test', [PushController::class, 'test']);

        Route::get('/notification-preferences', [NotificationPreferenceController::class, 'show']);
        Route::put('/notification-preferences', [NotificationPreferenceController::class, 'update']);
    });
});
