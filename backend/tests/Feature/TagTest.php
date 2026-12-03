<?php

namespace Tests\Feature;

use App\Models\Journal;
use App\Models\Tag;
use Illuminate\Foundation\Testing\RefreshDatabase;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TagTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Sanctum::actingAs($this->user);
    }

    public function test_can_fetch_tags_with_usage_count(): void
    {
        $tag = $this->user->tags()->create(['name' => 'Frontend', 'slug' => 'frontend']);
        
        $journal = $this->user->journals()->create([
            'activity_date' => '2026-11-30',
            'title' => 'Test Journal',
            'description' => 'Description'
        ]);
        $journal->tags()->attach($tag->id);

        $response = $this->getJson('/api/v1/tags');

        $response->assertStatus(200)
            ->assertJsonPath('data.0.name', 'Frontend')
            ->assertJsonPath('data.0.journals_count', 1);
    }

    public function test_can_create_tag(): void
    {
        $response = $this->postJson('/api/v1/tags', ['name' => 'Backend']);

        $response->assertStatus(201)
            ->assertJsonPath('data.name', 'Backend');

        $this->assertDatabaseHas('tags', ['name' => 'Backend']);
    }

    public function test_cannot_create_duplicate_tag(): void
    {
        $this->user->tags()->create(['name' => 'Frontend', 'slug' => 'frontend']);

        $response = $this->postJson('/api/v1/tags', ['name' => 'Frontend']);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['name']);
    }

    public function test_can_update_tag(): void
    {
        $tag = $this->user->tags()->create(['name' => 'Old Name', 'slug' => 'old-name']);

        $response = $this->putJson("/api/v1/tags/{$tag->id}", ['name' => 'New Name']);

        $response->assertStatus(200)
            ->assertJsonPath('data.name', 'New Name');

        $this->assertDatabaseHas('tags', ['name' => 'New Name', 'slug' => 'new-name']);
    }

    public function test_can_delete_tag_and_keep_journals(): void
    {
        $tag = $this->user->tags()->create(['name' => 'To Delete', 'slug' => 'to-delete']);
        $journal = $this->user->journals()->create([
            'activity_date' => '2026-11-30',
            'title' => 'Journal to keep',
            'description' => 'Desc'
        ]);
        $journal->tags()->attach($tag->id);

        $response = $this->deleteJson("/api/v1/tags/{$tag->id}");

        $response->assertStatus(200);
        $this->assertDatabaseMissing('tags', ['id' => $tag->id]);
        $this->assertDatabaseMissing('journal_tag', ['tag_id' => $tag->id]);
        $this->assertDatabaseHas('journals', ['id' => $journal->id]);
    }

    public function test_tag_pagination_and_all_bypass(): void
    {
        for ($i = 1; $i <= 14; $i++) {
            $this->user->tags()->create([
                'name' => "Tag {$i}",
                'slug' => "tag-{$i}",
            ]);
        }

        // Default pagination: 10 per page
        $res = $this->getJson('/api/v1/tags');
        $res->assertStatus(200)
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.per_page', 10)
            ->assertJsonPath('meta.total', 14);

        // Bypass pagination with all=true
        $resAll = $this->getJson('/api/v1/tags?all=true');
        $resAll->assertStatus(200)
            ->assertJsonCount(14, 'data');
    }
}
