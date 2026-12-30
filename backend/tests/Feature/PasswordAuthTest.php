<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PasswordAuthTest extends TestCase
{
    use RefreshDatabase;

    // ===== Task 1: set/ubah password =====

    public function test_set_password_works_when_user_has_none(): void
    {
        $user = User::factory()->create(['password' => null]);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/auth/password', [
                'password' => 'rahasia123',
                'password_confirmation' => 'rahasia123',
            ])
            ->assertOk()
            ->assertJsonPath('data.password_set', true);

        $this->assertTrue(Hash::check('rahasia123', $user->fresh()->password));
    }

    public function test_set_password_requires_authentication(): void
    {
        $this->postJson('/api/v1/auth/password', [
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ])->assertUnauthorized();
    }

    public function test_set_password_requires_current_password_when_one_exists(): void
    {
        $user = User::factory()->create(['password' => Hash::make('lama1234')]);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/auth/password', [
                'password' => 'baru1234',
                'password_confirmation' => 'baru1234',
            ])
            ->assertStatus(422);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/auth/password', [
                'current_password' => 'lama1234',
                'password' => 'baru1234',
                'password_confirmation' => 'baru1234',
            ])
            ->assertOk();

        $this->assertTrue(Hash::check('baru1234', $user->fresh()->password));
    }

    public function test_set_password_rejects_short_password(): void
    {
        $user = User::factory()->create(['password' => null]);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/auth/password', [
                'password' => 'pendek',
                'password_confirmation' => 'pendek',
            ])
            ->assertStatus(422);
    }

    // ===== Task 2: login password =====

    public function test_password_login_authenticates_same_google_account(): void
    {
        $user = User::factory()->create(['google_id' => 'g-123', 'password' => Hash::make('rahasia123')]);

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'rahasia123'])
            ->assertOk()
            ->assertJsonPath('data.user.id', $user->id);

        $this->assertAuthenticatedAs($user, 'web');
        $this->assertSame('g-123', $user->fresh()->google_id);
    }

    public function test_login_normalizes_email_case(): void
    {
        $user = User::factory()->create(['email' => 'budi@x.id', 'password' => Hash::make('rahasia123')]);

        $this->postJson('/api/v1/auth/login', ['email' => '  BUDI@X.ID  ', 'password' => 'rahasia123'])
            ->assertOk()
            ->assertJsonPath('data.user.id', $user->id);

        $this->assertAuthenticatedAs($user, 'web');
    }

    public function test_login_wrong_password_and_google_only_return_identical_generic_error(): void
    {
        $withPw = User::factory()->create(['password' => Hash::make('rahasia123')]);
        $googleOnly = User::factory()->create(['password' => null]);

        $a = $this->postJson('/api/v1/auth/login', ['email' => $withPw->email, 'password' => 'salah123'])->assertStatus(401);
        $b = $this->postJson('/api/v1/auth/login', ['email' => $googleOnly->email, 'password' => 'apapun'])->assertStatus(401);
        $c = $this->postJson('/api/v1/auth/login', ['email' => 'tidakada@x.id', 'password' => 'apapun'])->assertStatus(401);

        $this->assertSame('Email atau password salah.', $a->json('message'));
        $this->assertSame($a->json('message'), $b->json('message'));
        $this->assertSame($a->json('message'), $c->json('message'));
    }

    public function test_login_rate_limits_after_five_attempts(): void
    {
        $user = User::factory()->create(['password' => Hash::make('rahasia123')]);

        foreach (range(1, 5) as $i) {
            $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'salah123'])->assertStatus(401);
        }

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'rahasia123'])->assertStatus(429);
    }

    public function test_login_runs_hash_check_even_when_account_does_not_exist(): void
    {
        // Timing oracle: Hash::check wajib berjalan di semua jalur kegagalan
        // (email tak terdaftar), bukan hanya saat user valid.
        Hash::shouldReceive('check')->once()->andReturn(false);

        $this->postJson('/api/v1/auth/login', ['email' => 'tidakada@x.id', 'password' => 'apapun'])
            ->assertStatus(401)
            ->assertJsonPath('message', 'Email atau password salah.');
    }

    public function test_set_password_rate_limits_after_six_attempts(): void
    {
        $user = User::factory()->create(['password' => Hash::make('rahasia123')]);

        $attempt = fn () => $this->actingAs($user, 'sanctum')->postJson('/api/v1/auth/password', [
            'current_password' => 'salah',
            'password' => 'barubaru123',
            'password_confirmation' => 'barubaru123',
        ]);

        foreach (range(1, 6) as $i) {
            $attempt()->assertStatus(422);
        }

        $attempt()->assertStatus(429);
    }

    public function test_me_never_exposes_password_field(): void
    {
        $user = User::factory()->create(['password' => Hash::make('rahasia123')]);

        $resp = $this->actingAs($user, 'sanctum')->getJson('/api/v1/auth/me')->assertOk();
        $this->assertArrayNotHasKey('password', $resp->json('data.user'));
        $this->assertTrue($resp->json('data.user.password_set'));

        $googleOnly = User::factory()->create(['password' => null]);
        $this->assertFalse(
            $this->actingAs($googleOnly, 'sanctum')->getJson('/api/v1/auth/me')->json('data.user.password_set')
        );
    }
}
