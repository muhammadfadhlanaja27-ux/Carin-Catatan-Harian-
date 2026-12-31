<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DeleteAccountTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Storage::fake('public');
    }

    public function test_delete_account_removes_user_and_all_data(): void
    {
        // Login sesi nyata (bukan actingAs) supaya matinya sesi benar-benar teruji.
        $this->postJson('/api/v1/auth/login', [
            'email' => $this->user->email,
            'password' => 'password',
        ])->assertOk();

        $journal = $this->user->journals()->create([
            'activity_date' => '2026-12-04',
            'title' => 'Jurnal Hapus',
            'description' => 'Isi jurnal',
        ]);
        Storage::disk('public')->put('attachments/hapus.jpg', 'file-lama');
        Storage::disk('public')->put('attachments/hapus-thumb.jpg', 'thumb-lama'); // dibuat ImageOptimizer::store
        $journal->attachments()->create(['file_path' => 'attachments/hapus.jpg']);

        $task = $this->user->tasks()->create(['title' => 'Tugas Hapus']);
        $task->subtasks()->create(['user_id' => $this->user->id, 'title' => 'Sub Hapus']);
        $task->activities()->create([
            'user_id' => $this->user->id,
            'type' => 'manual_note',
            'action' => 'catat',
            'description' => 'Aktivitas hapus',
        ]);
        $tag = $this->user->tags()->create(['name' => 'Tag Hapus', 'slug' => 'tag-hapus']);
        $journal->tags()->attach($tag->id); // relasi pivot ikut teruji

        $this->deleteJson('/api/v1/auth/account', ['email' => $this->user->email])
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseCount('users', 0);
        $this->assertDatabaseCount('journals', 0);
        $this->assertDatabaseCount('tasks', 0);
        $this->assertDatabaseCount('tags', 0);
        $this->assertDatabaseCount('subtasks', 0);
        $this->assertDatabaseCount('task_activities', 0);
        $this->assertDatabaseCount('journal_attachments', 0);
        Storage::disk('public')->assertMissing('attachments/hapus.jpg');
        Storage::disk('public')->assertMissing('attachments/hapus-thumb.jpg');

        // Guard 'sanctum' pada harness test masih menyimpan user hasil request sebelumnya
        // (app hidup sama antar-request; production = bootstrap segar tiap request).
        $sg = $this->app['auth']->guard('sanctum');
        $rs = new \ReflectionProperty($sg, 'user');
        $rs->setAccessible(true);
        $stale = $rs->getValue($sg)?->id ?? null;

        // Simulasikan request baru: buang cache guard lintas-request.
        $this->app['auth']->forgetGuards();

        $this->getJson('/api/v1/auth/me')->assertUnauthorized();

        $this->assertNotNull($stale, 'guard sanctum harus menyimpan user stale dari request sebelumnya (bukti mekanisme)');
    }

    public function test_delete_account_works_for_google_only_user(): void
    {
        $this->user->update(['password' => null]); // akun Google tanpa password
        Sanctum::actingAs($this->user);

        $this->deleteJson('/api/v1/auth/account', ['email' => $this->user->email])
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseCount('users', 0);
    }

    public function test_delete_account_rejects_wrong_email(): void
    {
        Sanctum::actingAs($this->user);

        $this->deleteJson('/api/v1/auth/account', ['email' => 'bukan-email-user@example.com'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);

        $this->assertDatabaseHas('users', ['id' => $this->user->id]);
    }

    public function test_delete_account_requires_auth(): void
    {
        $this->deleteJson('/api/v1/auth/account', ['email' => 'siapa-saja@example.com'])
            ->assertUnauthorized();
    }
}
