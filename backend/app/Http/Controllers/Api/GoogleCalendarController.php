<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\GoogleCalendarService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GoogleCalendarController extends Controller
{
    public function __construct(protected GoogleCalendarService $googleCalendarService)
    {
    }

    public function status(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => 'Status koneksi Google Calendar',
            'data' => $this->googleCalendarService->getConnectionInfo($request->user()),
        ]);
    }

    public function disconnect(Request $request): JsonResponse
    {
        $this->googleCalendarService->disconnect($request->user());

        return response()->json([
            'success' => true,
            'message' => 'Koneksi Google Calendar berhasil diputus',
            'data' => null,
        ]);
    }

    public function syncAll(Request $request): JsonResponse
    {
        try {
            $result = $this->googleCalendarService->syncAll($request->user());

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
