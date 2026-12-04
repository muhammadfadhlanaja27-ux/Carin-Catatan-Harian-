<?php

namespace Tests\Feature;

use App\Models\JournalAttachment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class JournalAttachmentFileTest extends TestCase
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
        $journal = $user->journals()->create([
            'activity_date' => '2026-12-04',
            'title' => 'Jurnal Bukti',
            'description' => 'Deskripsi',
        ]);

        return $journal->attachments()->create(['file_path' => $path]);
    }

    public function test_owner_can_preview_journal_attachment(): void
    {
        Storage::disk('public')->put('attachments/bukti.jpg', 'dummy');
        $attachment = $this->makeAttachment($this->user);

        $response = $this->get("/api/v1/journal-attachments/{$attachment->id}/file");

        $response->assertOk();
        $this->assertStringContainsString('no-store', $response->headers->get('cache-control'));
    }

    public function test_other_user_cannot_access_journal_attachment(): void
    {
        Storage::disk('public')->put('attachments/bukti.jpg', 'dummy');
        $attachment = $this->makeAttachment(User::factory()->create());

        $this->get("/api/v1/journal-attachments/{$attachment->id}/file")->assertNotFound();
    }
}
