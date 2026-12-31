<?php

namespace Tests\Feature;

use App\Models\Journal;
use App\Models\Task;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TaskManagerTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Sanctum::actingAs($this->user);
    }

    public function test_can_create_task_with_default_values(): void
    {
        $payload = [
            'title' => 'Tugas Baru Otomatis',
        ];

        $response = $this->postJson('/api/v1/tasks', $payload);

        $response->assertStatus(201)
            ->assertJsonPath('data.title', 'Tugas Baru Otomatis')
            ->assertJsonPath('data.priority', 'medium')
            ->assertJsonPath('data.status', 'todo');

        $this->assertDatabaseHas('tasks', [
            'title' => 'Tugas Baru Otomatis',
            'priority' => 'medium',
            'status' => 'todo',
        ]);
    }

    public function test_can_filter_tasks_by_status_and_urgency(): void
    {
        $today = Carbon::now('Asia/Jakarta');

        $tUrgent = $this->user->tasks()->create([
            'title' => 'Tugas Mendesak',
            'deadline_date' => $today->copy()->addDay()->toDateString(),
            'status' => 'in_progress',
        ]);

        $tSoon = $this->user->tasks()->create([
            'title' => 'Tugas Segera',
            'deadline_date' => $today->copy()->addDays(5)->toDateString(),
            'status' => 'todo',
        ]);

        $tDone = $this->user->tasks()->create([
            'title' => 'Tugas Selesai',
            'status' => 'done',
        ]);

        // Filter status: in_progress
        $resStatus = $this->getJson('/api/v1/tasks?status=in_progress');
        $resStatus->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $tUrgent->id);

        // Filter urgency: soon
        $resUrgency = $this->getJson('/api/v1/tasks?urgency=soon');
        $resUrgency->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $tSoon->id);
    }

    public function test_can_search_tasks_by_keyword(): void
    {
        $this->user->tasks()->create([
            'title' => 'Desain Antarmuka Mobile',
            'description' => 'Gunakan Figma untuk layout HP',
        ]);

        $this->user->tasks()->create([
            'title' => 'Integrasi API Database',
            'description' => 'Koneksikan controller dengan model',
        ]);

        $response = $this->getJson('/api/v1/tasks?search=figma');
        $response->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Desain Antarmuka Mobile');
    }

    public function test_setting_status_done_sets_and_clears_completed_at(): void
    {
        $task = $this->user->tasks()->create([
            'title' => 'Pengujian Status Done',
            'status' => 'todo',
        ]);

        $this->assertNull($task->completed_at);

        $resDone = $this->putJson("/api/v1/tasks/{$task->id}", ['status' => 'done']);
        $resDone->assertStatus(200)
            ->assertJsonPath('data.status', 'done');

        $task->refresh();
        $this->assertNotNull($task->completed_at);

        $resReopen = $this->putJson("/api/v1/tasks/{$task->id}", ['status' => 'in_progress']);
        $resReopen->assertStatus(200)
            ->assertJsonPath('data.status', 'in_progress');

        $task->refresh();
        $this->assertNull($task->completed_at);
    }

    public function test_deleting_task_sets_associated_journal_task_id_to_null(): void
    {
        $task = $this->user->tasks()->create([
            'title' => 'Tugas yang akan dihapus',
        ]);

        $journal = $this->user->journals()->create([
            'activity_date' => '2026-11-30',
            'title' => 'Jurnal Terkait Tugas',
            'description' => 'Deskripsi jurnal',
            'task_id' => $task->id,
        ]);

        $this->assertEquals($task->id, $journal->task_id);

        $response = $this->deleteJson("/api/v1/tasks/{$task->id}");
        $response->assertStatus(200);

        $this->assertDatabaseMissing('tasks', ['id' => $task->id]);

        $journal->refresh();
        $this->assertNull($journal->task_id);
        $this->assertDatabaseHas('journals', ['id' => $journal->id]);
    }

    public function test_can_filter_tasks_by_month_and_keep_undated_tasks(): void
    {
        $inMonthStart = $this->user->tasks()->create([
            'title' => 'Tugas Awal November',
            'deadline_date' => '2026-11-01',
        ]);

        $inMonthEnd = $this->user->tasks()->create([
            'title' => 'Tugas Akhir November',
            'deadline_date' => '2026-11-30',
        ]);

        $outsideMonth = $this->user->tasks()->create([
            'title' => 'Tugas Desember',
            'deadline_date' => '2026-12-01',
        ]);

        $undated = $this->user->tasks()->create([
            'title' => 'Tugas Tanpa Deadline',
        ]);

        $response = $this->getJson('/api/v1/tasks?month=2026-11');
        $response->assertStatus(200)
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('meta.total', 3);

        $ids = collect($response->json('data'))->pluck('id')->all();
        $this->assertContains($inMonthStart->id, $ids);
        $this->assertContains($inMonthEnd->id, $ids);
        $this->assertContains($undated->id, $ids);
        $this->assertNotContains($outsideMonth->id, $ids);

        $this->getJson('/api/v1/tasks?month=2026-13')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['month']);
    }

    public function test_month_range_stays_correct_when_today_is_day_31(): void
    {
        // createFromFormat('Y-m') mengisi hari kosong dari tanggal hari ini;
        // tanggal 31 membuat November + 31 hari meluber ke Desember.
        \Carbon\Carbon::setTestNow('2031-05-31 10:00:00');

        try {
            $inApril = $this->user->tasks()->create([
                'title' => 'Tugas Tengah April',
                'deadline_date' => '2031-04-15',
            ]);

            $response = $this->getJson('/api/v1/tasks?month=2031-04');

            $response->assertStatus(200);
            $ids = collect($response->json('data'))->pluck('id')->all();
            $this->assertContains($inApril->id, $ids);
            $this->assertSame(1, $response->json('meta.total'));
        } finally {
            \Carbon\Carbon::setTestNow();
        }
    }

    public function test_tasks_pagination_and_validation(): void
    {
        for ($i = 1; $i <= 12; $i++) {
            $this->user->tasks()->create([
                'title' => "Tugas Pagination {$i}",
                'status' => 'todo',
            ]);
        }

        // Default pagination: 10 per page
        $res = $this->getJson('/api/v1/tasks');
        $res->assertStatus(200)
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.per_page', 10)
            ->assertJsonPath('meta.total', 12)
            ->assertJsonPath('meta.last_page', 2);

        // Page 2
        $resPage2 = $this->getJson('/api/v1/tasks?page=2');
        $resPage2->assertStatus(200)
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.from', 11)
            ->assertJsonPath('meta.to', 12);

        // Page beyond total items
        $resPageEmpty = $this->getJson('/api/v1/tasks?page=99');
        $resPageEmpty->assertStatus(200)
            ->assertJsonCount(0, 'data')
            ->assertJsonPath('meta.from', null)
            ->assertJsonPath('meta.to', null);

        // Out of bound per_page rejected
        $resInvalid = $this->getJson('/api/v1/tasks?per_page=0');
        $resInvalid->assertStatus(422)
            ->assertJsonValidationErrors(['per_page']);
    }

    public function test_task_detail_includes_linked_journal_attachments(): void
    {
        $task = $this->user->tasks()->create(['title' => 'Tugas dengan Bukti']);
        $journal = $this->user->journals()->create([
            'task_id' => $task->id,
            'activity_date' => '2026-12-04',
            'title' => 'Jurnal Bukti',
            'description' => 'Deskripsi',
        ]);
        $attachment = $journal->attachments()->create([
            'file_path' => 'attachments/bukti.jpg',
            'caption' => 'Tangkapan layar',
        ]);

        $this->getJson("/api/v1/tasks/{$task->id}")
            ->assertOk()
            ->assertJsonPath('data.journals.0.attachments.0.id', $attachment->id)
            ->assertJsonPath('data.journals.0.attachments.0.caption', 'Tangkapan layar');
    }
}
