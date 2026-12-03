<?php

namespace Tests\Feature;

use App\Models\Subtask;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SubtaskTest extends TestCase
{
    use RefreshDatabase;

    public function test_subtask_endpoints_require_authentication(): void
    {
        $user = User::factory()->create();
        $task = $user->tasks()->create(['title' => 'Tugas uji']);

        $this->getJson("/api/v1/tasks/{$task->id}/subtasks")->assertUnauthorized();
        $this->postJson("/api/v1/tasks/{$task->id}/subtasks", ['title' => 'Sub'])
            ->assertUnauthorized();
    }

    public function test_can_create_toggle_and_auto_complete_task_when_all_root_subtasks_done(): void
    {
        $user = User::factory()->create();
        $task = $user->tasks()->create(['title' => 'Tugas checklist']);
        Sanctum::actingAs($user);

        $root = $this->postJson("/api/v1/tasks/{$task->id}/subtasks", ['title' => 'Root 1'])
            ->assertCreated()
            ->json('data');
        $this->postJson("/api/v1/tasks/{$task->id}/subtasks", ['title' => 'Root 2'])
            ->assertCreated();

        $this->postJson("/api/v1/tasks/{$task->id}/subtasks/{$root['id']}/toggle")
            ->assertOk()
            ->assertJsonPath('data.is_completed', true);

        $this->assertSame('todo', $task->fresh()->status);

        $root2 = Subtask::where('task_id', $task->id)->where('title', 'Root 2')->first();
        $this->postJson("/api/v1/tasks/{$task->id}/subtasks/{$root2->id}/toggle")->assertOk();

        $task = $task->fresh();
        $this->assertSame('done', $task->status);
        $this->assertNotNull($task->completed_at);
    }

    public function test_user_cannot_access_another_users_subtasks(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $task = $owner->tasks()->create(['title' => 'Milik owner']);
        $subtask = Subtask::create([
            'task_id' => $task->id,
            'user_id' => $owner->id,
            'title' => 'Privat',
            'order_index' => 1,
        ]);

        Sanctum::actingAs($other);

        $this->getJson("/api/v1/tasks/{$task->id}/subtasks")->assertNotFound();
        $this->postJson("/api/v1/tasks/{$task->id}/subtasks", ['title' => 'Baru'])->assertNotFound();
        $this->postJson("/api/v1/tasks/{$task->id}/subtasks/{$subtask->id}/toggle")->assertNotFound();
        $this->deleteJson("/api/v1/tasks/{$task->id}/subtasks/{$subtask->id}")->assertNotFound();
    }

    public function test_deleting_parent_subtask_cascades_children(): void
    {
        $user = User::factory()->create();
        $task = $user->tasks()->create(['title' => 'Cascade']);
        Sanctum::actingAs($user);

        $parent = $this->postJson("/api/v1/tasks/{$task->id}/subtasks", ['title' => 'Parent'])
            ->assertCreated()
            ->json('data');
        $child = $this->postJson("/api/v1/tasks/{$task->id}/subtasks", [
            'title' => 'Child',
            'parent_id' => $parent['id'],
        ])->assertCreated()->json('data');

        $this->deleteJson("/api/v1/tasks/{$task->id}/subtasks/{$parent['id']}")->assertOk();

        $this->assertDatabaseMissing('subtasks', ['id' => $parent['id']]);
        $this->assertDatabaseMissing('subtasks', ['id' => $child['id']]);
    }
}
