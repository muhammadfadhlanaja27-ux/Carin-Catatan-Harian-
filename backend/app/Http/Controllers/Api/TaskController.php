<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Task;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TaskController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $status = $request->query('status');
        $urgency = $request->query('urgency');

        $todayWib = Carbon::now('Asia/Jakarta')->toDateString();

        $query = Task::withCount('journals');

        if ($status) {
            $query->where('status', $status);
        }

        $tasks = $query->orderByUrgency($todayWib)->get();

        if ($urgency) {
            $tasks = $tasks->filter(fn($task) => $task->urgency === $urgency)->values();
        }

        return response()->json([
            'success' => true,
            'message' => 'Daftar tugas berhasil dimuat',
            'data' => $tasks,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'required|string|max:200',
            'description' => 'nullable|string',
            'deadline_date' => 'nullable|date',
            'priority' => 'nullable|in:low,medium,high',
            'status' => 'nullable|in:todo,in_progress,done',
        ]);

        if (isset($validated['status']) && $validated['status'] === 'done') {
            $validated['completed_at'] = Carbon::now('Asia/Jakarta');
        }

        $task = Task::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Tugas berhasil dibuat',
            'data' => $task,
        ], 201);
    }

    public function show(int $id): JsonResponse
    {
        $task = Task::with('journals')->findOrFail($id);

        return response()->json([
            'success' => true,
            'message' => 'Detail tugas berhasil dimuat',
            'data' => $task,
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $task = Task::findOrFail($id);

        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:200',
            'description' => 'nullable|string',
            'deadline_date' => 'nullable|date',
            'priority' => 'sometimes|in:low,medium,high',
            'status' => 'sometimes|in:todo,in_progress,done',
        ]);

        if (array_key_exists('status', $validated)) {
            if ($validated['status'] === 'done' && $task->status !== 'done') {
                $validated['completed_at'] = Carbon::now('Asia/Jakarta');
            } elseif ($validated['status'] !== 'done' && $task->status === 'done') {
                $validated['completed_at'] = null;
            }
        }

        $task->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Tugas berhasil diperbarui',
            'data' => $task->fresh(),
        ]);
    }

    public function destroy(int $id): JsonResponse
    {
        $task = Task::findOrFail($id);
        $task->delete();

        return response()->json([
            'success' => true,
            'message' => 'Tugas berhasil dihapus',
            'data' => null,
        ]);
    }
}
