<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\GoogleOAuthService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_protected_endpoints_require_authentication(): void
    {
        $this->getJson('/api/v1/tasks')->assertUnauthorized();
        $this->getJson('/api/v1/journals')->assertUnauthorized();
        $this->getJson('/api/v1/tags')->assertUnauthorized();
        $this->getJson('/api/v1/dashboard')->assertUnauthorized();
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_browser_request_without_json_header_gets_401_not_500(): void
    {
        // Tanpa header Accept/X-Requested-With: Authenticate melempar AuthenticationException
        // tanpa JSON, lalu mencari route('login') yang tidak ada -> dulu 500.
        $this->get('/api/v1/dashboard')->assertStatus(401);
        $this->get('/api/v1/auth/me')->assertStatus(401);
    }

    public function test_google_redirect_returns_auth_url_and_stores_state(): void
    {
        config(['sanctum.stateful' => ['localhost:5173']]);

        $state = null;
        $this->mock(GoogleOAuthService::class, function ($mock) use (&$state) {
            $mock->shouldReceive('getAuthUrl')
                ->once()
                ->andReturnUsing(function (string $value) use (&$state) {
                    $state = $value;

                    return 'https://accounts.google.com/o/oauth2/auth?client_id=test';
                });
        });

        $this->withHeader('Origin', 'http://localhost:5173')
            ->withHeader('Referer', 'http://localhost:5173/')
            ->getJson('/api/v1/auth/google/redirect')
            ->assertOk()
            ->assertJsonPath('data.auth_url', 'https://accounts.google.com/o/oauth2/auth?client_id=test');

        $this->assertNotNull($state);
        $this->assertTrue(Cache::has('google_oauth_state:'.$state));
    }

    public function test_google_redirect_starts_session_without_origin_or_referer(): void
    {
        $state = null;
        $this->mock(GoogleOAuthService::class, function ($mock) use (&$state) {
            $mock->shouldReceive('getAuthUrl')
                ->once()
                ->andReturnUsing(function (string $value) use (&$state) {
                    $state = $value;

                    return 'https://accounts.google.com/o/oauth2/v2/auth?client_id=test';
                });
        });

        $this->getJson('/api/v1/auth/google/redirect')
            ->assertOk()
            ->assertJsonPath('data.auth_url', 'https://accounts.google.com/o/oauth2/v2/auth?client_id=test');

        $this->assertNotNull($state);
        $this->assertTrue(Cache::has('google_oauth_state:'.$state));
    }

    public function test_google_callback_rejects_invalid_state(): void
    {
        config(['services.google.frontend_url' => 'http://localhost:5173']);

        Cache::put('google_oauth_state:other-state', true, now()->addMinutes(10));

        $this->get('/api/v1/auth/google/callback?code=abc&state=wrong-state')
            ->assertRedirect(
                'http://localhost:5173/#login?error='.urlencode('State OAuth tidak valid. Silakan coba login lagi.')
            );
    }

    public function test_google_callback_logs_in_user_with_valid_state(): void
    {
        config(['services.google.frontend_url' => 'http://localhost:5173']);

        $user = User::factory()->create();

        $this->mock(GoogleOAuthService::class, function ($mock) use ($user) {
            $mock->shouldReceive('handleCallback')
                ->once()
                ->with('valid-code')
                ->andReturn($user);
        });

        Cache::put('google_oauth_state:valid-state', true, now()->addMinutes(10));

        $this->get('/api/v1/auth/google/callback?code=valid-code&state=valid-state')
            ->assertRedirect('http://localhost:5173/#profil?login=success')
            ->assertCookie(config('session.cookie'));

        $this->assertAuthenticatedAs($user);
        $this->assertFalse(Cache::has('google_oauth_state:valid-state'));
    }

    public function test_me_returns_authenticated_user_and_calendar_status(): void
    {
        $user = User::factory()->create([
            'google_id' => 'google-123',
            'avatar_url' => 'https://example.com/avatar.png',
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.user.id', $user->id)
            ->assertJsonPath('data.user.email', $user->email)
            ->assertJsonPath('data.google.connected', false);
    }

    public function test_user_cannot_access_another_users_task(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();

        $task = $owner->tasks()->create([
            'title' => 'Tugas milik user lain',
            'priority' => 'medium',
            'status' => 'todo',
        ]);

        Sanctum::actingAs($other);

        $this->getJson("/api/v1/tasks/{$task->id}")->assertNotFound();
        $this->putJson("/api/v1/tasks/{$task->id}", ['title' => 'Diubah'])->assertNotFound();
        $this->deleteJson("/api/v1/tasks/{$task->id}")->assertNotFound();
    }

    public function test_tags_are_unique_per_user(): void
    {
        $first = User::factory()->create();
        $second = User::factory()->create();

        $first->tags()->create(['name' => 'Frontend', 'slug' => 'frontend']);

        Sanctum::actingAs($second);

        $this->postJson('/api/v1/tags', ['name' => 'Frontend'])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Frontend');

        $this->assertDatabaseHas('tags', [
            'user_id' => $first->id,
            'slug' => 'frontend',
        ]);
        $this->assertDatabaseHas('tags', [
            'user_id' => $second->id,
            'slug' => 'frontend',
        ]);
    }

    public function test_user_cannot_access_another_users_journal_or_tag(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();

        $journal = $owner->journals()->create([
            'activity_date' => now('Asia/Jakarta')->toDateString(),
            'title' => 'Jurnal privat',
            'description' => 'Milik user lain.',
        ]);
        $tag = $owner->tags()->create(['name' => 'Privat', 'slug' => 'privat']);

        Sanctum::actingAs($other);

        $this->getJson("/api/v1/journals/{$journal->id}")->assertNotFound();
        $this->deleteJson("/api/v1/journals/{$journal->id}")->assertNotFound();
        $this->putJson("/api/v1/tags/{$tag->id}", ['name' => 'Diubah'])->assertNotFound();
        $this->deleteJson("/api/v1/tags/{$tag->id}")->assertNotFound();
    }

    public function test_journal_task_relation_must_belong_to_same_user(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();

        $task = $owner->tasks()->create([
            'title' => 'Tugas privat',
            'priority' => 'medium',
            'status' => 'todo',
        ]);

        Sanctum::actingAs($other);

        $this->postJson('/api/v1/journals', [
            'activity_date' => now('Asia/Jakarta')->toDateString(),
            'title' => 'Jurnal dengan tugas user lain',
            'description' => 'Tidak boleh tersimpan.',
            'task_id' => $task->id,
        ])->assertUnprocessable();
    }
}
