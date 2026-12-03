<?php

namespace Tests\Feature;

use App\Models\Journal;
use App\Models\Task;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Sanctum::actingAs($this->user);
    }

    public function test_can_load_dashboard_daily(): void
    {
        $today = Carbon::now('Asia/Jakarta')->toDateString();

        $this->user->journals()->create([
            'activity_date' => $today,
            'title' => 'Kegiatan Hari Ini',
            'description' => 'Mengerjakan fitur dashboard',
        ]);

        $response = $this->getJson('/api/v1/dashboard?period=daily');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'period' => 'daily',
                    'recap' => [
                        'type' => 'daily',
                        'has_journal' => true,
                        'journal_count' => 1,
                    ],
                ],
            ]);
    }

    public function test_tasks_are_ordered_by_urgency_rules(): void
    {
        $today = Carbon::now('Asia/Jakarta');

        $scheduledTask = $this->user->tasks()->create([
            'title' => 'Tugas Terjadwal Jauh',
            'deadline_date' => $today->copy()->addDays(12)->toDateString(),
            'priority' => 'high',
            'status' => 'todo',
        ]);

        $noDeadlineTask = $this->user->tasks()->create([
            'title' => 'Tugas Tanpa Tenggat',
            'deadline_date' => null,
            'priority' => 'high',
            'status' => 'todo',
        ]);

        $urgentTask = $this->user->tasks()->create([
            'title' => 'Tugas Mendesak Besok',
            'deadline_date' => $today->copy()->addDays(1)->toDateString(),
            'priority' => 'low',
            'status' => 'todo',
        ]);

        $soonTask = $this->user->tasks()->create([
            'title' => 'Tugas Segera 4 Hari',
            'deadline_date' => $today->copy()->addDays(4)->toDateString(),
            'priority' => 'medium',
            'status' => 'todo',
        ]);

        $response = $this->getJson('/api/v1/dashboard');

        $response->assertStatus(200);
        $tasks = $response->json('data.priority_tasks');

        $this->assertCount(4, $tasks);
        $this->assertEquals($urgentTask->id, $tasks[0]['id']);
        $this->assertEquals('urgent', $tasks[0]['urgency']);
        $this->assertEquals($soonTask->id, $tasks[1]['id']);
        $this->assertEquals('soon', $tasks[1]['urgency']);
        $this->assertEquals($scheduledTask->id, $tasks[2]['id']);
        $this->assertEquals('scheduled', $tasks[2]['urgency']);
        $this->assertEquals($noDeadlineTask->id, $tasks[3]['id']);
    }

    public function test_can_toggle_task_status_to_done_and_back(): void
    {
        $task = $this->user->tasks()->create([
            'title' => 'Tugas Selesai Test',
            'priority' => 'medium',
            'status' => 'todo',
        ]);

        $this->assertNull($task->completed_at);

        $res1 = $this->putJson("/api/v1/tasks/{$task->id}", ['status' => 'done']);
        $res1->assertStatus(200)
            ->assertJsonPath('data.status', 'done');

        $task->refresh();
        $this->assertNotNull($task->completed_at);

        $res2 = $this->putJson("/api/v1/tasks/{$task->id}", ['status' => 'todo']);
        $res2->assertStatus(200)
            ->assertJsonPath('data.status', 'todo');

        $task->refresh();
        $this->assertNull($task->completed_at);
    }

    public function test_can_export_weekly_recap_excel(): void
    {
        $today = Carbon::now('Asia/Jakarta');

        $this->user->journals()->create([
            'activity_date' => $today->toDateString(),
            'title' => 'Export Test Journal',
            'description' => 'Test export excel',
        ]);

        $response = $this->get('/api/v1/recaps/export?period=weekly');

        $response->assertStatus(200);
        $this->assertStringContainsString('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', $response->headers->get('content-type'));
    }
}
