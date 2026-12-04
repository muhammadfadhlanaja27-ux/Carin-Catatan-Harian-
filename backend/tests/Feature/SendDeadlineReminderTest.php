<?php

namespace Tests\Feature;

use App\Models\NotificationPreference;
use App\Models\Task;
use App\Models\User;
use App\Services\WebPushService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SendDeadlineReminderTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Sanctum::actingAs($this->user);
        $this->user->notificationPreference()->create();
        $this->user->pushSubscriptions()->create([
            'endpoint' => 'https://push.example.com/deadline',
            'p256dh' => 'key',
            'auth' => 'auth',
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function makeTask(array $overrides = []): Task
    {
        return $this->user->tasks()->create(array_merge([
            'title' => 'Tugas Deadline',
            'deadline_date' => '2026-12-10',
            'deadline_time' => '17:00',
            'priority' => 'high',
            'status' => 'todo',
        ], $overrides));
    }

    public function test_sends_h1_once_within_window(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-09 17:00:00', 'Asia/Jakarta'));
        $task = $this->makeTask();

        $this->mock(WebPushService::class, function ($mock) use ($task) {
            $mock->shouldReceive('send')
                ->once()
                ->withArgs(fn ($target, $payload) => $target->is($this->user)
                    && str_contains($payload['title'], $task->title)
                    && $payload['tag'] === "deadline-h1-{$task->id}")
                ->andReturn(1);
        });

        Artisan::call('notifications:deadline');

        $this->assertNotNull($task->fresh()->reminder_h1_sent_at);
        $this->assertNull($task->fresh()->reminder_h2_sent_at);

        Artisan::call('notifications:deadline');
        $this->assertNotNull($task->fresh()->reminder_h1_sent_at);
    }

    public function test_sends_h2_once_within_window(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-10 15:00:00', 'Asia/Jakarta'));
        $task = $this->makeTask();

        $this->mock(WebPushService::class, function ($mock) use ($task) {
            $mock->shouldReceive('send')
                ->once()
                ->withArgs(fn ($target, $payload) => $payload['tag'] === "deadline-h2-{$task->id}")
                ->andReturn(1);
        });

        Artisan::call('notifications:deadline');

        $this->assertNotNull($task->fresh()->reminder_h2_sent_at);
        $this->assertNull($task->fresh()->reminder_h1_sent_at);
    }

    public function test_skips_done_task(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-09 17:00:00', 'Asia/Jakarta'));
        $this->makeTask(['status' => 'done']);

        $this->mock(WebPushService::class, function ($mock) {
            $mock->shouldReceive('send')->never();
        });

        Artisan::call('notifications:deadline');

        $this->assertNull(Task::first()->reminder_h1_sent_at);
    }

    public function test_deadline_without_time_uses_end_of_day_wib(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-10 21:59:59', 'Asia/Jakarta'));
        $task = $this->makeTask(['deadline_time' => null]);

        $this->mock(WebPushService::class, function ($mock) use ($task) {
            $mock->shouldReceive('send')
                ->once()
                ->withArgs(fn ($target, $payload) => $payload['tag'] === "deadline-h2-{$task->id}")
                ->andReturn(1);
        });

        Artisan::call('notifications:deadline');

        $this->assertNotNull($task->fresh()->reminder_h2_sent_at);
    }

    public function test_skips_when_preference_disabled(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-09 17:00:00', 'Asia/Jakarta'));
        $task = $this->makeTask();
        NotificationPreference::where('user_id', $this->user->id)->first()->update(['deadline_h1_enabled' => false]);

        $this->mock(WebPushService::class, function ($mock) {
            $mock->shouldReceive('send')->never();
        });

        Artisan::call('notifications:deadline');

        $this->assertNull($task->fresh()->reminder_h1_sent_at);
    }

    public function test_deadline_change_resets_reminder_markers(): void
    {
        $task = $this->makeTask([
            'reminder_h1_sent_at' => '2026-12-09 17:00:00',
            'reminder_h2_sent_at' => '2026-12-10 15:00:00',
        ]);

        $this->putJson("/api/v1/tasks/{$task->id}", [
            'deadline_date' => '2026-12-11',
            'deadline_time' => '10:00',
        ])->assertOk();

        $fresh = $task->fresh();
        $this->assertNull($fresh->reminder_h1_sent_at);
        $this->assertNull($fresh->reminder_h2_sent_at);
    }
}
