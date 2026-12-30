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
}
