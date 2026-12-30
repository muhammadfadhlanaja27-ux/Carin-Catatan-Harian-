<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\GoogleOAuthService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

/**
 * Mengunci perilaku remember-me: login Google menaruh cookie recaller,
 * cookie itu mengembalikan autentikasi ketika sesi mati, dan logout
 * menghapus akses. Ini perangkat anti "sesi abis, harus login Google lagi".
 */
class RememberMeTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_google_menaruh_cookie_remember(): void
    {
        config(['services.google.frontend_url' => 'http://localhost:5173']);
        $user = User::factory()->create();

        $this->mock(GoogleOAuthService::class, function ($mock) use ($user) {
            $mock->shouldReceive('handleCallback')
                ->once()
                ->with('valid-code')
                ->andReturn($user);
        });

        Cache::put('google_oauth_state:remember-state', true, now()->addMinutes(10));

        $response = $this->get('/api/v1/auth/google/callback?code=valid-code&state=remember-state');

        $response->assertRedirect('http://localhost:5173/#profil?login=success');

        $recaller = collect($response->headers->getCookies())
            ->first(fn ($cookie) => str_contains($cookie->getName(), 'remember_web_'));

        $this->assertNotNull($recaller, 'login harus menaruh cookie recaller (remember_web_*)');
        $this->assertNotEmpty($recaller->getValue(), 'nilai cookie recaller tidak boleh kosong');
    }

    public function test_recaller_mengembalikan_autentikasi_ketika_sesi_matang(): void
    {
        $user = User::factory()->create();

        // Login via guard (sama seperti AuthController::callback), lalu ambil
        // nilai PLAINTEXT recaller dari cookie queue sebelum dienkripsi.
        Auth::guard('web')->login($user, true);

        $recaller = collect(app('cookie')->getQueuedCookies())
            ->first(fn ($cookie) => str_contains($cookie->getName(), 'remember_web_'));
        $this->assertNotNull($recaller, 'login dengan remember harus mengqueue cookie recaller');
        $value = $recaller->getValue();

        // Sesi "matang": data sesi dibuang, guard dilupakan (permintaan baru
        // nanti berdiri sendiri, persis seperti sesi kedaluwarsa di produksi).
        session()->invalidate();
        Auth::forgetGuards();

        // Eksimen: cookie disisipkan persis kondisi PASCA-decrypt ke request
        // yang dibaca guard — memisahkan logika app (token/hmac/retrieve)
        // dari plumbing enkripsi cookie framework.
        request()->cookies->set($recaller->getName(), $value);
        $restored = Auth::guard('web')->user();
        $this->assertNotNull($restored, 'recaller harus memulihkan user setelah sesi matang');
        $this->assertSame($user->id, $restored->id);
    }

    public function test_sesi_tanpa_cookie_apa_pun_tetap_ditolak(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user);
        $this->withHeader('Referer', 'http://localhost/')->getJson('/api/v1/auth/me')->assertOk();

        $this->withHeader('Referer', 'http://localhost/')->postJson('/api/v1/auth/logout')->assertOk();

        Auth::forgetGuards();

        $this->withHeader('Referer', 'http://localhost/')->getJson('/api/v1/auth/me')->assertUnauthorized();
    }
}
