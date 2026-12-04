<?php

namespace App\Services;

use App\Models\Task;
use Carbon\Carbon;

class TaskActivityService
{
    public function log(Task $task, string $action, string $description, ?array $metadata = null): void
    {
        $task->activities()->create([
            'user_id' => $task->user_id,
            'type' => 'system',
            'action' => $action,
            'description' => $description,
            'metadata' => $metadata,
            'created_at' => Carbon::now('Asia/Jakarta'),
            'updated_at' => Carbon::now('Asia/Jakarta'),
        ]);
    }
}
