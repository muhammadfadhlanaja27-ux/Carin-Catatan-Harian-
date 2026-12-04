<?php

namespace Tests\Feature;

use App\Models\Task;
use App\Models\User;
use App\Services\GoogleCalendarService;
use App\Services\TaskActivityService;
use Google\Client;
use Google\Service\Calendar\Event;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GoogleCalendarReminderTest extends TestCase
{
    use RefreshDatabase;

    public function test_build_event_sets_popup_reminders_h1_and_two_hours(): void
    {
        $user = User::factory()->create();
        $task = $user->tasks()->create([
            'title' => 'Tugas Berpengingat',
            'deadline_date' => '2026-12-10',
            'deadline_time' => '17:00',
            'priority' => 'high',
            'status' => 'todo',
        ]);

        $service = new TestableGoogleCalendarService(app(TaskActivityService::class));
        $event = $service->buildEventForTest($task);
        $reminders = $event->getReminders();

        $this->assertFalse($reminders->getUseDefault());
        $overrides = $reminders->getOverrides();
        $this->assertCount(2, $overrides);
        $this->assertSame('popup', $overrides[0]->getMethod());
        $this->assertSame(1440, $overrides[0]->getMinutes());
        $this->assertSame('popup', $overrides[1]->getMethod());
        $this->assertSame(120, $overrides[1]->getMinutes());
    }

    public function test_sync_all_updates_existing_events_and_creates_missing(): void
    {
        $user = User::factory()->create();
        $withEvent = $user->tasks()->create([
            'title' => 'Sudah Tersinkron',
            'deadline_date' => '2026-12-10',
            'status' => 'todo',
            'google_event_id' => 'existing-event',
        ]);
        $withoutEvent = $user->tasks()->create([
            'title' => 'Belum Tersinkron',
            'deadline_date' => '2026-12-11',
            'status' => 'todo',
        ]);

        $service = new FakeGoogleCalendarService(app(TaskActivityService::class));
        $result = $service->syncAll($user);

        $this->assertSame(2, $result['success']);
        $this->assertSame(0, $result['failed']);
        $this->assertSame([$withEvent->id], $service->updatedTaskIds);
        $this->assertSame([$withoutEvent->id], $service->createdTaskIds);
        $this->assertSame('existing-event', $withEvent->fresh()->google_event_id);
        $this->assertNotNull($withoutEvent->fresh()->google_event_id);
    }
}

class TestableGoogleCalendarService extends GoogleCalendarService
{
    public function buildEventForTest(Task $task): Event
    {
        return $this->buildEvent($task);
    }
}

class FakeGoogleCalendarService extends GoogleCalendarService
{
    public array $createdTaskIds = [];

    public array $updatedTaskIds = [];

    protected function clientFor(User $user): Client
    {
        return new Client;
    }

    public function createEvent(User $user, Task $task): ?string
    {
        $this->createdTaskIds[] = $task->id;

        return 'event-'.$task->id;
    }

    public function updateEvent(User $user, Task $task): ?string
    {
        $this->updatedTaskIds[] = $task->id;

        return $task->google_event_id;
    }
}
