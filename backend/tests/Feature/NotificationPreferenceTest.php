<?php

namespace Tests\Feature;

use App\Models\NotificationPreference;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class NotificationPreferenceTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Sanctum::actingAs($this->user);
    }

    public function test_get_creates_default_preferences(): void
    {
        $this->getJson('/api/v1/notification-preferences')
            ->assertOk()
            ->assertJsonPath('data.push_enabled', true)
            ->assertJsonPath('data.journal_reminder_enabled', true)
            ->assertJsonPath('data.journal_reminder_time', '17:00')
            ->assertJsonPath('data.deadline_h1_enabled', true)
            ->assertJsonPath('data.deadline_h2_enabled', true);

        $this->assertDatabaseHas('notification_preferences', [
            'user_id' => $this->user->id,
            'journal_reminder_time' => '17:00',
        ]);
    }

    public function test_put_updates_preferences(): void
    {
        $this->putJson('/api/v1/notification-preferences', [
            'push_enabled' => false,
            'journal_reminder_enabled' => true,
            'journal_reminder_time' => '16:30',
            'deadline_h1_enabled' => false,
            'deadline_h2_enabled' => true,
        ])
            ->assertOk()
            ->assertJsonPath('data.push_enabled', false)
            ->assertJsonPath('data.journal_reminder_time', '16:30')
            ->assertJsonPath('data.deadline_h1_enabled', false);

        $this->assertDatabaseHas('notification_preferences', [
            'user_id' => $this->user->id,
            'push_enabled' => false,
            'journal_reminder_time' => '16:30',
            'deadline_h1_enabled' => false,
        ]);
    }

    public function test_put_rejects_invalid_time(): void
    {
        $this->putJson('/api/v1/notification-preferences', [
            'journal_reminder_time' => '25:00',
        ])->assertUnprocessable();
    }

    public function test_preferences_are_isolated_per_user(): void
    {
        $other = User::factory()->create();
        $other->notificationPreference()->create(['journal_reminder_time' => '08:00']);

        $this->getJson('/api/v1/notification-preferences')
            ->assertOk()
            ->assertJsonPath('data.journal_reminder_time', '17:00');

        $this->assertDatabaseHas('notification_preferences', [
            'user_id' => $other->id,
            'journal_reminder_time' => '08:00',
        ]);
        $this->assertSame(2, NotificationPreference::count());
    }
}
