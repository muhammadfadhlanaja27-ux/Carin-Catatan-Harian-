<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PushSubscription;
use App\Services\WebPushService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PushController extends Controller
{
    public function publicKey(): JsonResponse
    {
        $publicKey = $this->validPublicKey();

        if (! $publicKey || ! config('services.push.vapid_private_key')) {
            return response()->json([
                'success' => false,
                'message' => 'VAPID belum dikonfigurasi atau public key tidak valid di server',
            ], 503);
        }

        return response()->json([
            'success' => true,
            'message' => 'Public key berhasil dimuat',
            'data' => ['publicKey' => $publicKey],
        ]);
    }

    private function validPublicKey(): ?string
    {
        $key = trim((string) config('services.push.vapid_public_key'));

        if ($key === '' || ! preg_match('/^[A-Za-z0-9_-]+$/', $key)) {
            return null;
        }

        $padding = str_repeat('=', (4 - strlen($key) % 4) % 4);
        $decoded = base64_decode(strtr($key, '-_', '+/').$padding, true);

        if ($decoded === false || strlen($decoded) !== 65 || ord($decoded[0]) !== 4) {
            return null;
        }

        return $key;
    }

    public function subscribe(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => ['required', 'string', 'max:512'],
            'keys' => ['required', 'array'],
            'keys.p256dh' => ['required', 'string', 'max:255'],
            'keys.auth' => ['required', 'string', 'max:255'],
        ]);

        $user = $request->user();
        $existing = PushSubscription::where('endpoint', $validated['endpoint'])->first();

        if ($existing && $existing->user_id !== $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'Endpoint sudah terdaftar pada akun lain',
            ], 422);
        }

        if ($existing) {
            $existing->update([
                'p256dh' => $validated['keys']['p256dh'],
                'auth' => $validated['keys']['auth'],
            ]);
            $subscription = $existing;
        } else {
            $subscription = $user->pushSubscriptions()->create([
                'endpoint' => $validated['endpoint'],
                'p256dh' => $validated['keys']['p256dh'],
                'auth' => $validated['keys']['auth'],
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Notifikasi berhasil diaktifkan',
            'data' => [
                'id' => $subscription->id,
                'endpoint' => $subscription->endpoint,
            ],
        ]);
    }

    public function unsubscribe(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => ['required', 'string', 'max:512'],
        ]);

        PushSubscription::where('user_id', $request->user()->id)
            ->where('endpoint', $validated['endpoint'])
            ->delete();

        return response()->json([
            'success' => true,
            'message' => 'Notifikasi berhasil dinonaktifkan',
            'data' => null,
        ]);
    }

    public function test(Request $request, WebPushService $pushService): JsonResponse
    {
        $user = $request->user();

        if (! $user->pushSubscriptions()->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Belum ada langganan notifikasi pada perangkat ini',
            ], 422);
        }

        if (! config('services.push.vapid_public_key') || ! config('services.push.vapid_private_key')) {
            return response()->json([
                'success' => false,
                'message' => 'VAPID belum dikonfigurasi di server',
            ], 503);
        }

        try {
            $sent = $pushService->send($user, [
                'title' => 'Uji Notifikasi Carin',
                'body' => 'Notifikasi Web Push berhasil dikirim dari aplikasi Carin.',
                'url' => '/#profil',
                'tag' => 'carin-test',
            ]);
        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Konfigurasi Web Push tidak valid di server',
            ], 503);
        }

        if ($sent === 0) {
            return response()->json([
                'success' => false,
                'message' => 'Tidak ada notifikasi yang terkirim. Coba aktifkan ulang notifikasi.',
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'Notifikasi uji berhasil dikirim',
            'data' => ['sent' => $sent],
        ]);
    }
}
