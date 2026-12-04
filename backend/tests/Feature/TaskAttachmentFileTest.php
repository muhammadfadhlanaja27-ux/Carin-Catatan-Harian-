<?php

namespace Tests\Feature;

use App\Models\JournalAttachment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TaskAttachmentFileTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Sanctum::actingAs($this->user);
        Storage::fake('public');
    }

    private function makeAttachment(User $user, string $path = 'attachments/bukti.jpg'): JournalAttachment
    {
        $task = $user->tasks()->create(['title' => 'Tugas Contoh']);
        $journal = $user->journals()->create([
            'task_id' => $task->id,
            'activity_date' => '2026-12-04',
            'title' => 'Jurnal Bukti',
            'description' => 'Deskripsi',
        ]);

        return $journal->attachments()->create(['file_path' => $path]);
    }

    public function test_owner_can_download_linked_attachment_with_clean_filename(): void
    {
        Storage::disk('public')->put('attachments/bukti.jpg', 'dummy');
        $attachment = $this->makeAttachment($this->user);

        $response = $this->get("/api/v1/task-attachments/{$attachment->id}/file?download=1");

        $response->assertOk();
        $this->assertStringContainsString(
            "attachment; filename=bukti-tugas-contoh-2026-12-04-{$attachment->id}.jpg",
            $response->headers->get('content-disposition')
        );
        $this->assertStringContainsString('no-store', $response->headers->get('cache-control'));
    }

    public function test_inline_preview_is_not_served_as_attachment(): void
    {
        Storage::disk('public')->put('attachments/bukti.jpg', 'dummy');
        $attachment = $this->makeAttachment($this->user);

        $response = $this->get("/api/v1/task-attachments/{$attachment->id}/file");

        $response->assertOk();
        $this->assertStringNotContainsString(
            'attachment',
            (string) $response->headers->get('content-disposition')
        );
    }

    public function test_other_user_cannot_access_attachment(): void
    {
        $other = User::factory()->create();
        $attachment = $this->makeAttachment($other);
        Storage::disk('public')->put('attachments/bukti.jpg', 'dummy');

        $this->get("/api/v1/task-attachments/{$attachment->id}/file")->assertNotFound();
    }

    public function test_missing_file_returns_404(): void
    {
        $attachment = $this->makeAttachment($this->user);

        $this->get("/api/v1/task-attachments/{$attachment->id}/file")->assertNotFound();
    }

    public function test_external_file_path_returns_404(): void
    {
        $attachment = $this->makeAttachment($this->user, 'https://example.com/bukti.jpg');

        $this->get("/api/v1/task-attachments/{$attachment->id}/file")->assertNotFound();
    }

    public function test_path_traversal_is_rejected(): void
    {
        Storage::disk('local')->put('secret.jpg', 'secret');
        $attachment = $this->makeAttachment($this->user, '../secret.jpg');

        $this->get("/api/v1/task-attachments/{$attachment->id}/file")->assertNotFound();
    }
}
