<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;
use ZipArchive;

class ExportTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Storage::fake('public');
    }

    public function test_export_returns_valid_zip_with_data_and_attachments(): void
    {
        Sanctum::actingAs($this->user);

        $journal = $this->user->journals()->create([
            'activity_date' => '2026-12-04',
            'title' => 'Jurnal Ekspor',
            'description' => 'Isi jurnal untuk ekspor',
        ]);
        Storage::disk('public')->put('attachments/bukti.jpg', 'isi-file-bukti');
        $attachment = $journal->attachments()->create(['file_path' => 'attachments/bukti.jpg']);

        $task = $this->user->tasks()->create([
            'title' => 'Tugas Ekspor',
            'deadline_date' => '2026-12-10',
            'deadline_time' => '17:00',
            'status' => 'todo',
        ]);
        $task->subtasks()->create(['user_id' => $this->user->id, 'title' => 'Subtask Ekspor', 'is_completed' => false]);
        $task->activities()->create(['user_id' => $this->user->id, 'type' => 'manual_note', 'action' => 'catat manual', 'description' => 'Aktivitas ekspor']);

        $response = $this->get('/api/v1/auth/export');

        $response->assertOk();
        $this->assertStringContainsString('application/zip', (string) $response->headers->get('content-type'));
        $this->assertStringContainsString('carin-export-', (string) $response->headers->get('content-disposition'));
        $this->assertStringContainsString('.zip', (string) $response->headers->get('content-disposition'));

        $zipPath = $this->writeToTempZip($response->streamedContent());
        $zip = new ZipArchive;
        $this->assertTrue($zip->open($zipPath) === true);

        $data = json_decode($zip->getFromName('data.json'), true);
        $this->assertIsArray($data);
        $this->assertSame($this->user->id, $data['user']['id']);
        $this->assertSame('Jurnal Ekspor', $data['journals'][0]['title']);
        $this->assertSame('Tugas Ekspor', $data['tasks'][0]['title']);
        $this->assertNotEmpty($data['subtasks']);
        $this->assertNotEmpty($data['task_activities']);
        $this->assertArrayHasKey('notification_preferences', $data);
        $this->assertArrayHasKey('exported_at', $data);

        $raw = $zip->getFromName('data.json');
        $this->assertStringNotContainsString('"password"', $raw);
        $this->assertStringNotContainsString('remember_token', $raw);

        $this->assertSame('isi-file-bukti', $zip->getFromName("lampiran/{$attachment->id}_bukti.jpg"));
        $zip->close();
    }

    public function test_export_works_with_empty_data(): void
    {
        Sanctum::actingAs($this->user);

        $response = $this->get('/api/v1/auth/export');

        $response->assertOk();
        $zipPath = $this->writeToTempZip($response->streamedContent());
        $zip = new ZipArchive;
        $this->assertTrue($zip->open($zipPath) === true);

        $data = json_decode($zip->getFromName('data.json'), true);
        $this->assertSame([], $data['journals']);
        $this->assertSame([], $data['tasks']);
        $this->assertSame([], $data['subtasks']);
        $this->assertSame([], $data['task_activities']);
        $this->assertSame([], $data['tags']);
        $zip->close();
    }

    public function test_export_requires_auth(): void
    {
        $this->get('/api/v1/auth/export')->assertUnauthorized();
    }

    private function writeToTempZip(string $content): string
    {
        $path = tempnam(sys_get_temp_dir(), 'carin-export-') . '.zip';
        file_put_contents($path, $content);

        return $path;
    }
}
