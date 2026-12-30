<?php

namespace Tests\Feature;

use App\Models\CustomHoliday;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CustomHolidayTest extends TestCase
{
    use RefreshDatabase;

    public function test_toggle_adds_then_removes(): void
    {
        Sanctum::actingAs($user = User::factory()->create());

        $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-12-15'])
            ->assertOk()
            ->assertJsonPath('data.is_custom_holiday', true);
        $this->assertDatabaseHas('custom_holidays', ['user_id' => $user->id, 'date' => '2026-12-15']);

        $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-12-15'])
            ->assertOk()
            ->assertJsonPath('data.is_custom_holiday', false);
        $this->assertDatabaseMissing('custom_holidays', ['user_id' => $user->id, 'date' => '2026-12-15']);
    }

    public function test_toggle_rejects_invalid_date(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '15-12-2026'])->assertStatus(422);
        $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-13-40'])->assertStatus(422);
        $this->postJson('/api/v1/calendar/red-dates/toggle', [])->assertStatus(422);
    }

    public function test_toggle_is_scoped_per_user(): void
    {
        $a = User::factory()->create();
        $b = User::factory()->create();

        Sanctum::actingAs($a);
        $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-12-15'])->assertOk();

        Sanctum::actingAs($b);
        $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-12-15'])->assertOk();

        $this->assertSame(1, CustomHoliday::where('date', '2026-12-15')->where('user_id', $a->id)->count());
        $this->assertSame(1, CustomHoliday::where('date', '2026-12-15')->where('user_id', $b->id)->count());

        // Toggle kedua kali oleh user B hanya menghapus milik B
        $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-12-15'])
            ->assertJsonPath('data.is_custom_holiday', false);
        $this->assertSame(1, CustomHoliday::where('date', '2026-12-15')->where('user_id', $a->id)->count());
        $this->assertSame(0, CustomHoliday::where('date', '2026-12-15')->where('user_id', $b->id)->count());
    }

    public function test_calendar_payload_includes_flag(): void
    {
        Sanctum::actingAs($user = User::factory()->create());

        $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-12-15'])->assertOk();

        $json = $this->getJson('/api/v1/calendar?month=2026-12')->assertOk()->json();
        $this->assertTrue($json['data']['days']['2026-12-15']['is_custom_holiday']);
        $this->assertFalse($json['data']['days']['2026-12-16']['is_custom_holiday']);
    }

    public function test_toggle_requires_authentication(): void
    {
        $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-12-15'])->assertUnauthorized();
    }
}
