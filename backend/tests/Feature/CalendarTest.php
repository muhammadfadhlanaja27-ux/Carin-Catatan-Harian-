<?php

namespace Tests\Feature;

use App\Models\Journal;
use App\Models\Task;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CalendarTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Sanctum::actingAs($this->user);
    }

    public function test_can_fetch_calendar_for_specified_month(): void
    {
        $month = '2026-11';

        // Buat jurnal pada 15 Nov 2026
        $this->user->journals()->create([
            'activity_date' => '2026-11-15',
            'title' => 'Kegiatan Tengah Bulan',
            'description' => 'Mengerjakan modul kalender',
        ]);

        // Buat tugas dengan deadline 15 Nov 2026
        $this->user->tasks()->create([
            'title' => 'Tugas Deadline Tengah Bulan',
            'deadline_date' => '2026-11-15',
            'priority' => 'high',
            'status' => 'todo',
        ]);

        $response = $this->getJson("/api/v1/calendar?month={$month}");

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'month' => '2026-11',
                ],
            ]);

        $days = $response->json('data.days');
        $this->assertArrayHasKey('2026-11-15', $days);
        $this->assertTrue($days['2026-11-15']['has_journal']);
        $this->assertEquals(1, $days['2026-11-15']['journal_count']);
        $this->assertCount(1, $days['2026-11-15']['journals']);
        $this->assertCount(1, $days['2026-11-15']['deadlines']);

        // Pastikan tanggal lain yang kosong tetap terpetakan dengan nilai default
        $this->assertArrayHasKey('2026-11-01', $days);
        $this->assertFalse($days['2026-11-01']['has_journal']);
        $this->assertEquals(0, $days['2026-11-01']['journal_count']);
    }

    public function test_calendar_defaults_to_current_month_when_param_omitted(): void
    {
        $todayWib = Carbon::now('Asia/Jakarta');
        $currentMonth = $todayWib->format('Y-m');

        $response = $this->getJson('/api/v1/calendar');

        $response->assertStatus(200)
            ->assertJsonPath('data.month', $currentMonth)
            ->assertJsonPath('data.today', $todayWib->toDateString());
    }

    public function test_rejects_invalid_month_format(): void
    {
        $response = $this->getJson('/api/v1/calendar?month=invalid-date');
        $response->assertStatus(422)
            ->assertJsonValidationErrors(['month']);

        $response2 = $this->getJson('/api/v1/calendar?month=2026-13');
        $response2->assertStatus(422)
            ->assertJsonValidationErrors(['month']);
    }

    public function test_calendar_journal_includes_attachments_for_detail_modal(): void
    {
        $journal = $this->user->journals()->create([
            'activity_date' => '2026-11-15',
            'title' => 'Kegiatan dengan Foto',
            'description' => 'Dokumentasi',
        ]);
        $attachment = $journal->attachments()->create([
            'file_path' => 'attachments/bukti.jpg',
            'caption' => 'Bukti kegiatan',
        ]);

        $response = $this->getJson('/api/v1/calendar?month=2026-11');

        $response->assertOk()
            ->assertJsonPath('data.days.2026-11-15.journals.0.attachments.0.id', $attachment->id)
            ->assertJsonPath('data.days.2026-11-15.journals.0.attachments.0.caption', 'Bukti kegiatan');
    }

    public function test_calendar_february_does_not_overflow(): void
    {
        $response = $this->getJson('/api/v1/calendar?month=2026-02');
        $response->assertStatus(200)
            ->assertJsonPath('data.month', '2026-02');

        $days = $response->json('data.days');
        $this->assertArrayHasKey('2026-02-01', $days);
        $this->assertArrayHasKey('2026-02-28', $days);
        $this->assertArrayNotHasKey('2026-02-29', $days);
        $this->assertArrayNotHasKey('2026-03-01', $days);
    }
}
