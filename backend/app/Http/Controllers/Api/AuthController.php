<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\GoogleCalendarService;
use App\Services\GoogleOAuthService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function __construct(
        protected GoogleOAuthService $googleOAuthService,
        protected GoogleCalendarService $googleCalendarService,
    ) {
    }

    /**
     * Membuat URL otorisasi Google dan menyimpan state OAuth di session.
     */
    public function redirect(Request $request): JsonResponse
    {
        if (!$request->hasSession()) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi tidak tersedia. Buka aplikasi melalui frontend Carin.',
            ], 400);
        }

        $state = Str::random(40);
        $request->session()->put('google_oauth_state', $state);

        return response()->json([
            'success' => true,
            'message' => 'URL otorisasi Google',
            'data' => [
                'auth_url' => $this->googleOAuthService->getAuthUrl($state),
            ],
        ]);
    }

    /**
     * Menangani callback Google: login session + simpan token Calendar.
     */
    public function callback(Request $request): RedirectResponse
    {
        $frontendUrl = rtrim((string) config('services.google.frontend_url', 'http://localhost:5173'), '/');
        $errorUrl = $frontendUrl . '/#login?error=';

        if ($request->query('error')) {
            return redirect()->away($errorUrl . urlencode((string) $request->query('error')));
        }

        $code = $request->query('code');
        $state = $request->query('state');
        $sessionState = $request->session()->pull('google_oauth_state');

        if (!$code) {
            return redirect()->away($errorUrl . urlencode('Authorization code tidak ditemukan.'));
        }

        if (!$state || !$sessionState || !hash_equals($sessionState, (string) $state)) {
            return redirect()->away($errorUrl . urlencode('State OAuth tidak valid. Silakan coba login lagi.'));
        }

        try {
            $user = $this->googleOAuthService->handleCallback((string) $code);

            Auth::guard('web')->login($user, true);
            $request->session()->regenerate();

            return redirect()->away($frontendUrl . '/#profil?login=success');
        } catch (\Throwable $e) {
            report($e);

            return redirect()->away($errorUrl . urlencode('Login Google gagal. Silakan coba lagi.'));
        }
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'success' => true,
            'message' => 'Data pengguna aktif',
            'data' => [
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'avatar_url' => $user->avatar_url,
                ],
                'google' => $this->googleCalendarService->getConnectionInfo($user),
            ],
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json([
            'success' => true,
            'message' => 'Berhasil keluar.',
            'data' => null,
        ]);
    }
}
