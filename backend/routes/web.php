<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Fallback SPA: halaman publik frontend (build di public/index.html) harus
// bisa dibuka langsung lewat path murni dan di-refresh tanpa login —
// syarat verifikasi Google OAuth. Eksak dua path ini saja supaya /api,
// /up, dan 404 aset tidak tersentuh.
Route::get('/{page}', function () {
    $file = base_path('public/index.html');

    abort_unless(is_file($file), 404);

    return response()->file($file);
})->where('page', 'privacy|terms');
