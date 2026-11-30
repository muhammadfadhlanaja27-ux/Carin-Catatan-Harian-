<?php

use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\RecapExportController;
use App\Http\Controllers\Api\TaskController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index']);
    Route::get('/recaps/export', [RecapExportController::class, 'export']);

    Route::apiResource('tasks', TaskController::class);
});

