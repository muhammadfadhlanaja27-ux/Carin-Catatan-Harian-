<?php

namespace Tests\Feature;

use App\Models\Journal;
use App\Models\JournalAttachment;
use App\Models\Tag;
use App\Models\Task;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class JournalTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Sanctum::actingAs($this->user);
    }

    public function test_can_create_journal_with_only_mandatory_fields(): void
    {
        $today = Carbon::now('Asia/Jakarta')->toDateString();

        $payload = [
            'activity_date' => $today,
            'title' => 'Pencatatan Harian Sederhana',
            'description' => 'Mengerjakan refactor komponen formulir',
        ];

        $response = $this->postJson('/api/v1/journals', $payload);

        $response->assertStatus(201)
            ->assertJson([
                'success' => true,
                'data' => [
                    'activity_date' => $today,
                    'title' => 'Pencatatan Harian Sederhana',
                    'description' => 'Mengerjakan refactor komponen formulir',
                    'task_id' => null,
                    'issue' => null,
                    'solution' => null,
                ],
            ]);

        $this->assertDatabaseHas('journals', [
            'title' => 'Pencatatan Harian Sederhana',
        ]);
    }

    public function test_can_create_journal_with_optional_fields_tags_and_attachments(): void
    {
        Storage::fake('public');

        $task = $this->user->tasks()->create([
            'title' => 'Tugas Frontend',
            'priority' => 'high',
            'status' => 'in_progress',
        ]);

        $file1 = UploadedFile::fake()->image('bukti1.jpg');
        $file2 = UploadedFile::fake()->image('bukti2.png');

        $payload = [
            'activity_date' => '2026-11-30',
            'title' => 'Integrasi API Presensi',
            'description' => 'Membuat form integrasi presensi',
            'task_id' => $task->id,
            'issue' => 'Response data besar',
            'solution' => 'Menambahkan pagination',
            'tags' => ['Frontend', 'Debugging'],
            'attachments' => [$file1, $file2],
            'captions' => ['Tampilan desktop', 'Tampilan mobile'],
        ];

        $response = $this->post('/api/v1/journals', $payload);

        $response->assertStatus(201)
            ->assertJsonPath('data.task.id', $task->id)
            ->assertJsonPath('data.issue', 'Response data besar')
            ->assertJsonCount(2, 'data.tags')
            ->assertJsonCount(2, 'data.attachments');

        $journalId = $response->json('data.id');
        $journal = Journal::with(['tags', 'attachments'])->find($journalId);

        $this->assertCount(2, $journal->tags);
        $this->assertCount(2, $journal->attachments);

        // Verify files stored
        foreach ($journal->attachments as $att) {
            Storage::disk('public')->assertExists($att->file_path);
        }
    }

    public function test_can_update_journal_using_method_spoofing(): void
    {
        Storage::fake('public');

        $journal = $this->user->journals()->create([
            'activity_date' => '2026-11-29',
            'title' => 'Judul Lama',
            'description' => 'Deskripsi lama',
        ]);

        $newFile = UploadedFile::fake()->image('update.jpg');

        $payload = [
            '_method' => 'PUT',
            'title' => 'Judul Baru',
            'description' => 'Deskripsi baru',
            'tags' => ['Revisi'],
            'attachments' => [$newFile],
            'captions' => ['Bukti revisi'],
        ];

        $response = $this->post("/api/v1/journals/{$journal->id}", $payload);

        $response->assertStatus(200)
            ->assertJsonPath('data.title', 'Judul Baru')
            ->assertJsonPath('data.description', 'Deskripsi baru')
            ->assertJsonCount(1, 'data.tags')
            ->assertJsonCount(1, 'data.attachments');

        $this->assertDatabaseHas('journals', [
            'id' => $journal->id,
            'title' => 'Judul Baru',
        ]);
    }

    public function test_can_filter_journals_by_search_tag_and_date(): void
    {
        $tagFrontend = $this->user->tags()->create(['name' => 'Frontend', 'slug' => 'frontend']);
        $tagBackend = $this->user->tags()->create(['name' => 'Backend', 'slug' => 'backend']);

        $j1 = $this->user->journals()->create([
            'activity_date' => '2026-11-20',
            'title' => 'Pengerjaan Frontend UI',
            'description' => 'Membuat sidebar dan navbar',
        ]);
        $j1->tags()->attach($tagFrontend->id);

        $j2 = $this->user->journals()->create([
            'activity_date' => '2026-11-25',
            'title' => 'Pengerjaan Backend API',
            'description' => 'Membuat endpoint journal',
        ]);
        $j2->tags()->attach($tagBackend->id);

        // Filter search
        $resSearch = $this->getJson('/api/v1/journals?search=sidebar');
        $resSearch->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $j1->id);

        // Filter tag
        $resTag = $this->getJson('/api/v1/journals?tag=backend');
        $resTag->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $j2->id);

        // Filter date range
        $resDate = $this->getJson('/api/v1/journals?from=2026-11-22&to=2026-11-30');
        $resDate->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $j2->id);
    }

    public function test_can_delete_journal_and_attachment_files(): void
    {
        Storage::fake('public');

        $journal = $this->user->journals()->create([
            'activity_date' => '2026-11-30',
            'title' => 'Untuk Dihapus',
            'description' => 'Akan segera dihapus',
        ]);

        $filePath = 'attachments/test_delete.jpg';
        Storage::disk('public')->put($filePath, 'dummy content');

        $attachment = $journal->attachments()->create([
            'file_path' => $filePath,
            'caption' => 'Test file',
        ]);

        Storage::disk('public')->assertExists($filePath);

        $response = $this->deleteJson("/api/v1/journals/{$journal->id}");
        $response->assertStatus(200);

        $this->assertDatabaseMissing('journals', ['id' => $journal->id]);
        $this->assertDatabaseMissing('journal_attachments', ['id' => $attachment->id]);
        Storage::disk('public')->assertMissing($filePath);
    }

    public function test_can_delete_single_attachment(): void
    {
        Storage::fake('public');

        $journal = $this->user->journals()->create([
            'activity_date' => '2026-11-30',
            'title' => 'Jurnal Multi Lampiran',
            'description' => 'Uji hapus satu lampiran',
        ]);

        $filePath = 'attachments/single_delete.jpg';
        Storage::disk('public')->put($filePath, 'dummy');

        $attachment = $journal->attachments()->create([
            'file_path' => $filePath,
            'caption' => 'Hapus saya saja',
        ]);

        $response = $this->deleteJson("/api/v1/journal-attachments/{$attachment->id}");
        $response->assertStatus(200);

        $this->assertDatabaseMissing('journal_attachments', ['id' => $attachment->id]);
        $this->assertDatabaseHas('journals', ['id' => $journal->id]);
        Storage::disk('public')->assertMissing($filePath);
    }

    public function test_rejects_disallowed_file_types_in_attachments(): void
    {
        Storage::fake('public');

        $disallowedFile = UploadedFile::fake()->create('malicious.svg', 10, 'image/svg+xml');

        $payload = [
            'activity_date' => '2026-11-30',
            'title' => 'Uji File Terlarang',
            'description' => 'Test file type validation',
            'attachments' => [$disallowedFile],
        ];

        $response = $this->postJson('/api/v1/journals', $payload);
        $response->assertStatus(422)
            ->assertJsonValidationErrors(['attachments.0']);
    }

    public function test_journal_pagination_defaults_to_10_and_supports_custom_per_page(): void
    {
        for ($i = 1; $i <= 15; $i++) {
            $this->user->journals()->create([
                'activity_date' => '2026-11-01',
                'title' => "Jurnal Ke-{$i}",
                'description' => "Rincian {$i}",
            ]);
        }

        // Default pagination: 10 per page
        $resDefault = $this->getJson('/api/v1/journals');
        $resDefault->assertStatus(200)
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.per_page', 10)
            ->assertJsonPath('meta.total', 15)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonPath('meta.current_page', 1);

        // Custom per_page: 5
        $resCustom = $this->getJson('/api/v1/journals?per_page=5&page=2');
        $resCustom->assertStatus(200)
            ->assertJsonCount(5, 'data')
            ->assertJsonPath('meta.per_page', 5)
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.from', 6)
            ->assertJsonPath('meta.to', 10);

        // Validation error on per_page > 100 or < 1
        $resInvalid = $this->getJson('/api/v1/journals?per_page=150');
        $resInvalid->assertStatus(422)
            ->assertJsonValidationErrors(['per_page']);
    }
}
