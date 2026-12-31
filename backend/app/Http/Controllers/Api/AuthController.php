<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\JournalAttachment;
use App\Models\Subtask;
use App\Models\TaskActivity;
use App\Models\User;
use App\Services\GoogleCalendarService;
use App\Services\ImageOptimizer;
use App\Services\GoogleOAuthService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    /** Hash bcrypt cost-12 acak; hanya penyetara waktu verifikasi, bukan kredensial nyata. */
    private const TIMING_DUMMY_HASH = '$2y$12$88IWlRjSzgEFozpkdA5kS.CKP27YsZXb/lnOF.GbXh5J2aQIHbfn2';

    public function __construct(
        protected GoogleOAuthService $googleOAuthService,
        protected GoogleCalendarService $googleCalendarService,
    ) {}

    /**
     * Membuat URL otorisasi Google dan menyimpan state OAuth single-use di cache.
     */
    public function redirect(): JsonResponse
    {
        $state = Str::random(40);
        Cache::put('google_oauth_state:'.$state, true, now()->addMinutes(10));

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
        $errorUrl = $frontendUrl.'/#login?error=';

        if ($request->query('error')) {
            return redirect()->away($errorUrl.urlencode((string) $request->query('error')));
        }

        $code = $request->query('code');
        $state = (string) $request->query('state', '');

        if ($state === '' || ! Cache::pull('google_oauth_state:'.$state)) {
            return redirect()->away($errorUrl.urlencode('State OAuth tidak valid. Silakan coba login lagi.'));
        }

        if (! $code) {
            return redirect()->away($errorUrl.urlencode('Authorization code tidak ditemukan.'));
        }

        try {
            $user = $this->googleOAuthService->handleCallback((string) $code);

            Auth::guard('web')->login($user, true);
            $request->session()->regenerate();

            return redirect()->away($frontendUrl.'/#profil?login=success');
        } catch (\Throwable $e) {
            report($e);

            return redirect()->away($errorUrl.urlencode('Login Google gagal. Silakan coba lagi.'));
        }
    }

    /**
     * Login email+password: session guard sama dengan alur Google.
     * Pesan gagal selalu generik agar keberadaan akun tidak bocor;
     * maksimal 5 percobaan gagal per email+ip per menit.
     */
    public function login(Request $request): JsonResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);

        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $key = 'login:'.Str::lower($validated['email']).':'.$request->ip();

        if (RateLimiter::tooManyAttempts($key, 5)) {
            return response()->json([
                'success' => false,
                'message' => 'Terlalu banyak percobaan. Coba lagi dalam satu menit.',
            ], 429);
        }

        $user = User::where('email', $validated['email'])->first();

        // Hash::check selalu dijalankan (dummy hash saat akun tak ada/Google-only)
        // agar waktu respons identik — keberadaan akun tidak bocor lewat timing.
        $passwordOk = Hash::check($validated['password'], $user?->password ?? self::TIMING_DUMMY_HASH);

        if (! $user || $user->password === null || ! $passwordOk) {
            RateLimiter::hit($key, 60);

            return response()->json([
                'success' => false,
                'message' => 'Email atau password salah.',
            ], 401);
        }

        RateLimiter::clear($key);

        Auth::guard('web')->login($user, true);
        $request->session()->regenerate();

        return response()->json([
            'success' => true,
            'message' => 'Berhasil masuk.',
            'data' => [
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'avatar_url' => $user->avatar_url,
                    'password_set' => true,
                ],
            ],
        ]);
    }

    /**
     * Register publik: buat akun (email+password) lalu auto-login.
     * Rate-limit 5 request/menit per IP. Email duplikat balas 422 dengan
     * pesan eksplisit — register memang mengungkap keberadaan (keputusan desain).
     * Akun baru google_id null; login Google dengan email sama menyatu via
     * GoogleOAuthService (match google_id -> email).
     */
    public function register(Request $request): JsonResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ], [
            'email.unique' => 'Email sudah terdaftar.',
        ]);

        $key = 'register:'.$request->ip();

        if (RateLimiter::tooManyAttempts($key, 5)) {
            return response()->json([
                'success' => false,
                'message' => 'Terlalu banyak percobaan. Coba lagi dalam satu menit.',
            ], 429);
        }

        RateLimiter::hit($key, 60);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
        ]);

        Auth::guard('web')->login($user, true);
        $request->session()->regenerate();

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran berhasil.',
            'data' => [
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'avatar_url' => $user->avatar_url,
                    'password_set' => true,
                ],
            ],
        ]);
    }

    /**
     * Membuat/mengubah password login (pelengkap Google). Saat user sudah
     * punya password, perubahan wajib menyertakan current_password dulu.
     */
    public function setPassword(Request $request): JsonResponse
    {
        $rules = [
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ];

        if ($request->user()->password !== null) {
            $rules['current_password'] = ['required', 'current_password'];
        }

        $validated = $request->validate($rules);

        $request->user()->update(['password' => Hash::make($validated['password'])]);

        return response()->json([
            'success' => true,
            'message' => 'Password berhasil disimpan.',
            'data' => ['password_set' => true],
        ]);
    }

    /**
     * Menghapus akun beserta seluruh data terkait secara permanen.
     * Konfirmasi wajib berupa email milik user sendiri.
     */
    public function deleteAccount(Request $request): JsonResponse
    {
        $user = $request->user();

        $request->validate([
            'email' => ['required', 'email', Rule::in([$user->email])],
        ], [
            'email.in' => 'Email tidak cocok.',
        ]);

        // Logout dulu selagi user masih ada. SessionGuard::logout() memicu cycleRememberToken
        // yang menyimpan user — dijalankan SETELAH delete, akun justru ter-INSERT ulang (hidup lagi).
        Auth::guard('web')->logout();

        // Path lampiran dikumpulkan dulu; file dihapus dari disk setelah transaksi sukses.
        $filePaths = JournalAttachment::whereIn('journal_id', $user->journals()->select('id'))
            ->pluck('file_path')
            ->all();

        DB::transaction(function () use ($user) {
            JournalAttachment::whereIn('journal_id', $user->journals()->select('id'))->delete();
            $user->journals()->delete();
            Subtask::where('user_id', $user->id)->delete();
            TaskActivity::where('user_id', $user->id)->delete();
            $user->tasks()->delete();
            $user->tags()->delete();
            $user->notificationPreference()->delete();
            $user->pushSubscriptions()->delete();
            $user->googleToken()->delete();
            $user->tokens()->delete();
            $user->delete();
        });

        foreach ($filePaths as $path) {
            // ImageOptimizer::delete ikut menghapus file thumbnail sibling (-thumb.*).
            ImageOptimizer::delete((string) $path);
        }

        return response()->json([
            'success' => true,
            'message' => 'Akun dan seluruh data berhasil dihapus.',
        ]);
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
                    'password_set' => $user->password !== null,
                ],
                'google' => $this->googleCalendarService->getConnectionInfo($user),
            ],
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();

        // Request non-stateful (tanpa Referer/Origin) tak punya session store —
        // tanpa guard ini logout melempar 500, bukan sukses.
        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json([
            'success' => true,
            'message' => 'Berhasil keluar.',
            'data' => null,
        ]);
    }
}
