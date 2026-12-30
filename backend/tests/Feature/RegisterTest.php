<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RegisterTest extends TestCase
{
    use RefreshDatabase;

    public function test_register_creates_account_and_auto_logs_in(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Budi',
            'email' => 'budi@x.id',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ])
            ->assertOk()
            ->assertJsonPath('data.user.email', 'budi@x.id')
            ->assertJsonPath('data.user.password_set', true);

        $user = User::where('email', 'budi@x.id')->firstOrFail();
        $this->assertNotSame('rahasia123', $user->password);
        $this->assertNull($user->google_id);
        $this->assertNull($user->email_verified_at);
        $this->assertAuthenticatedAs($user, 'web');

        $me = $this->actingAs($user, 'sanctum')->getJson('/api/v1/auth/me')->assertOk();
        $this->assertArrayNotHasKey('password', $me->json('data.user'));
        $this->assertStringNotContainsString('rahasia123', $me->getContent());
    }

    public function test_register_duplicate_email_rejected_without_second_account(): void
    {
        User::factory()->create(['email' => 'budi@x.id']);

        $this->postJson('/api/v1/auth/register', [
            'name' => 'Palsu',
            'email' => 'budi@x.id',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ])
            ->assertStatus(422)
            ->assertJsonPath('errors.email.0', 'Email sudah terdaftar.');

        $this->assertSame(1, User::count());
    }

    public function test_register_rejects_short_password(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Budi',
            'email' => 'budi@x.id',
            'password' => 'pendek',
            'password_confirmation' => 'pendek',
        ])->assertStatus(422);

        $this->assertSame(0, User::count());
    }

    public function test_register_rate_limits_after_five_attempts(): void
    {
        foreach (range(1, 5) as $i) {
            $this->postJson('/api/v1/auth/register', [
                'name' => "User $i",
                'email' => "user{$i}@x.id",
                'password' => 'rahasia123',
                'password_confirmation' => 'rahasia123',
            ])->assertOk();
        }

        $this->assertSame(5, User::count());

        $this->postJson('/api/v1/auth/register', [
            'name' => 'User 6',
            'email' => 'user6@x.id',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ])->assertStatus(429);

        $this->assertSame(5, User::count());
    }

    public function test_register_requires_all_fields(): void
    {
        $this->postJson('/api/v1/auth/register', [])->assertStatus(422);

        $this->assertSame(0, User::count());
    }

    public function test_register_normalizes_email_case(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Budi',
            'email' => '  BUDI@X.ID  ',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ])
            ->assertOk()
            ->assertJsonPath('data.user.email', 'budi@x.id');

        $this->assertDatabaseHas('users', ['email' => 'budi@x.id']);

        User::factory()->create(['email' => 'sari@x.id']);

        $this->postJson('/api/v1/auth/register', [
            'name' => 'Palsu',
            'email' => 'SARI@X.ID',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ])
            ->assertStatus(422)
            ->assertJsonPath('errors.email.0', 'Email sudah terdaftar.');

        $this->assertSame(2, User::count());
    }
}
