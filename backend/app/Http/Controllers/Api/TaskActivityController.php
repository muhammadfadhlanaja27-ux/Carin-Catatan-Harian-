<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Task;
use App\Models\TaskActivity;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TaskActivityController extends Controller
{
    private function authorizeTask(Request $request, Task $task): void
    {
        abort_if($task->user_id !== $request->user()->id, 404);
    }

    public function index(Request $request, Task $task): JsonResponse
    {
        $this->authorizeTask($request, $task);

        $validated = $request->validate([
            'limit' => 'nullable|string|in:5,all',
        ]);

        $query = $task->activities();
        $total = $query->count();

        if (($validated['limit'] ?? '5') !== 'all') {
            $query->limit(5);
        }

        return response()->json([
            'success' => true,
            'message' => 'Aktivitas tugas berhasil dimuat',
            'data' => $query->get(),
            'meta' => ['total' => $total],
        ]);
    }

    public function store(Request $request, Task $task): JsonResponse
    {
        $this->authorizeTask($request, $task);

        $validated = $request->validate([
            'description' => 'required|string|max:255',
        ], [
            'description.required' => 'Catatan progres wajib diisi.',
            'description.max' => 'Catatan progres maksimal 255 karakter.',
        ]);

        $now = Carbon::now('Asia/Jakarta');
        $activity = $task->activities()->create([
            'user_id' => $request->user()->id,
            'type' => 'manual_note',
            'action' => 'note',
            'description' => trim($validated['description']),
            'metadata' => null,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Catatan progres berhasil ditambahkan',
            'data' => $activity,
        ], 201);
    }

    public function destroy(Request $request, Task $task, TaskActivity $activity): JsonResponse
    {
        $this->authorizeTask($request, $task);

        abort_if(
            $activity->task_id !== $task->id
                || $activity->type !== 'manual_note'
                || $activity->user_id !== $request->user()->id,
            404
        );

        $activity->delete();

        return response()->json([
            'success' => true,
            'message' => 'Catatan progres berhasil dihapus',
            'data' => null,
        ]);
    }
}
