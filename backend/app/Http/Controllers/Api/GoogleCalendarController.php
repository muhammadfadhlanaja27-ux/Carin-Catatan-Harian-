<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\GoogleCalendarService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;

class GoogleCalendarController extends Controller
{
    protected GoogleCalendarService $googleCalendarService;

    public function __construct(GoogleCalendarService $googleCalendarService)
    {
        $this->googleCalendarService = $googleCalendarService;
    }

    /**
     * Mengecek status koneksi Google Calendar.
     */
    public function status(): JsonResponse
    {
        $info = $this->googleCalendarService->getConnectionInfo();

        return response()->json([
            'success' => true,
            'message' => 'Status koneksi Google Calendar',
            'data' => $info,
        ]);
    }

    /**
     * Mendapatkan URL otorisasi Google OAuth 2.0.
     */
    public function auth(): JsonResponse
    {
        try {
            $authUrl = $this->googleCalendarService->getAuthUrl();

            return response()->json([
                'success' => true,
                'message' => 'URL otorisasi Google Calendar',
                'data' => [
                    'auth_url' => $authUrl,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal membuat URL otorisasi: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Callback Google OAuth 2.0 setelah user memberikan persetujuan.
     */
    public function callback(Request $request): RedirectResponse
    {
        $code = $request->query('code');
        $state = $request->query('state');

        $frontendUrl = config('services.google.frontend_url', 'http://localhost:5173');

        if (!$code) {
            return redirect(rtrim($frontendUrl, '/') . '/#kalender?google_error=' . urlencode('Authorization code tidak ditemukan'));
        }

        try {
            $this->googleCalendarService->storeToken($code);
            
            return redirect(rtrim($frontendUrl, '/') . '/#kalender?google_connected=true');
        } catch (\Exception $e) {
            return redirect(rtrim($frontendUrl, '/') . '/#kalender?google_error=' . urlencode($e->getMessage()));
        }
    }

    /**
     * Memutus koneksi Google Calendar.
     */
    public function disconnect(): JsonResponse
    {
        try {
            $this->googleCalendarService->disconnect();

            return response()->json([
                'success' => true,
                'message' => 'Koneksi Google Calendar berhasil diputus',
                'data' => null,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal memutus koneksi: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Sinkronisasi manual seluruh tugas aktif ke Google Calendar.
     */
    public function syncAll(): JsonResponse
    {
        try {
            $result = $this->googleCalendarService->syncAll();

            return response()->json([
                'success' => true,
                'message' => 'Sinkronisasi selesai',
                'data' => $result,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal sinkronisasi: ' . $e->getMessage(),
            ], 500);
        }
    }
}