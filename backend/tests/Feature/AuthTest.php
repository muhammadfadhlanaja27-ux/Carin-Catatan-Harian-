<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\GoogleOAuthService;
use Illuminate\Foundation\Testing\RefreshDatabase;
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

    public function test_google_redirect_returns_auth_url_and_stores_state(): void
    {
        config(['sanctum.stateful' => ['localhost:5173']]);

        $this->mock(GoogleOAuthService::class, function ($mock) {
            $mock->shouldReceive('getAuthUrl')
                ->once()
                ->with(\Mockery::type('string'))
                ->andReturn('https://accounts.google.com/o/oauth2/auth?client_id=test');
        });

        $this->withHeader('Origin', 'http://localhost:5173')
            ->withHeader('Referer', 'http://localhost:5173/')
            ->getJson('/api/v1/auth/google/redirect')
            ->assertOk()
            ->assertJsonPath('data.auth_url', 'https://accounts.google.com/o/oauth2/auth?client_id=test');

        $this->assertSame(40, strlen((string) session('google_oauth_state')));
    }

    public function test_google_redirect_starts_session_without_origin_or_referer(): void
    {
        $this->mock(GoogleOAuthService::class, function ($mock) {
            $mock->shouldReceive('getAuthUrl')
                ->once()
                ->andReturn('https://accounts.google.com/o/oauth2/v2/auth?client_id=test');
        });

        $this->getJson('/api/v1/auth/google/redirect')
            ->assertOk()
            ->assertJsonPath('data.auth_url', 'https://accounts.google.com/o/oauth2/v2/auth?client_id=test');

        $this->assertSame(40, strlen((string) session('google_oauth_state')));
    }

    public function test_oauth_state_survives_cookie_round_trip(): void
    {
        config([
            'session.driver' => 'database',
            'session.domain' => 'carin.hleven.my.id',
            'session.secure' => true,
        ]);

        $this->mock(GoogleOAuthService::class, function ($mock) {
            $mock->shouldReceive('getAuthUrl')
                ->once()
                ->andReturnUsing(fn (string $state) => 'https://accounts.google.com/o/oauth2/v2/auth?state='.$state);
            $mock->shouldReceive('handleCallback')
                ->once()
                ->andThrow(new \RuntimeException('stop after state validation'));
        });

        $response = $this->getJson('/api/v1/auth/google/redirect')->assertOk();
        parse_str((string) parse_url($response->json('data.auth_url'), PHP_URL_QUERY), $query);

        $this->withCookie(config('session.cookie'), session()->getId());

        $callback = $this->get('/api/v1/auth/google/callback?code=dummy&state='.$query['state']);

        $callback->assertRedirect();
        $location = urldecode((string) $callback->headers->get('Location'));
        $this->assertStringContainsString('Login Google gagal', $location);
        $this->assertStringNotContainsString('State OAuth', $location);
    }

    public function test_google_callback_rejects_invalid_state(): void
    {
        config(['services.google.frontend_url' => 'http://localhost:5173']);

        $this->withSession(['google_oauth_state' => 'expected-state'])
            ->get('/api/v1/auth/google/callback?code=abc&state=wrong-state')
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

        $this->withSession(['google_oauth_state' => 'valid-state'])
            ->get('/api/v1/auth/google/callback?code=valid-code&state=valid-state')
            ->assertRedirect('http://localhost:5173/#profil?login=success');

        $this->assertAuthenticatedAs($user);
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
