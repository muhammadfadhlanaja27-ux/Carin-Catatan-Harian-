<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Subtask;
use App\Models\Task;
use App\Services\TaskActivityService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SubtaskController extends Controller
{
    public function __construct(private TaskActivityService $activityService) {}

    private function authorizeTask(Request $request, Task $task): void
    {
        abort_if($task->user_id !== $request->user()->id, 404);
    }

    private function authorizeSubtask(Request $request, Task $task, Subtask $subtask): void
    {
        abort_if(
            $subtask->task_id !== $task->id || $subtask->user_id !== $request->user()->id,
            404
        );
    }

    public function index(Request $request, Task $task): JsonResponse
    {
        $this->authorizeTask($request, $task);
        $subtasks = $task->subtasks()->with('children')->get();
        return response()->json([
            'success' => true,
            'message' => 'Daftar subtask berhasil dimuat',
            'data' => $subtasks,
        ]);
    }

    public function store(Request $request, Task $task): JsonResponse
    {
        $this->authorizeTask($request, $task);
        $validated = $request->validate([
            'title' => 'required|string|max:200',
            'parent_id' => 'nullable|exists:subtasks,id',
            'order_index' => 'nullable|integer|min:0',
            'deadline_date' => 'nullable|date',
            'deadline_time' => 'nullable|date_format:H:i',
        ]);

        if (!empty($validated['deadline_time']) && empty($validated['deadline_date'])) {
            return response()->json([
                'success' => false,
                'message' => 'Tanggal selesai harus diisi sebelum menentukan jam selesai.',
            ], 422);
        }

        if (!empty($validated['deadline_date'])) {
            $validated['deadline_date'] = Carbon::parse($validated['deadline_date'], 'Asia/Jakarta')->toDateString();
        }
        if (empty($validated['deadline_date'])) {
            $validated['deadline_time'] = null;
        }

        if ($validated['parent_id'] ?? null) {
            $parent = Subtask::where('id', $validated['parent_id'])
                ->where('task_id', $task->id)->firstOrFail();
        }

        $validated['task_id'] = $task->id;
        $validated['user_id'] = $request->user()->id;
        $validated['order_index'] = $validated['order_index'] ?? $task->subtasks()->max('order_index') + 1;

        $subtask = Subtask::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Subtask berhasil dibuat',
            'data' => $subtask,
        ], 201);
    }

    public function update(Request $request, Task $task, Subtask $subtask): JsonResponse
    {
        $this->authorizeTask($request, $task);
        $this->authorizeSubtask($request, $task, $subtask);
        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:200',
            'is_completed' => 'sometimes|boolean',
            'order_index' => 'sometimes|integer|min:0',
            'deadline_date' => 'nullable|date',
            'deadline_time' => 'nullable|date_format:H:i',
        ]);

        $effectiveDeadlineDate = $validated['deadline_date'] ?? $subtask->deadline_date?->toDateString();
        if (array_key_exists('deadline_time', $validated) && !empty($validated['deadline_time']) && empty($effectiveDeadlineDate)) {
            return response()->json([
                'success' => false,
                'message' => 'Tanggal selesai harus diisi sebelum menentukan jam selesai.',
            ], 422);
        }

        if (array_key_exists('deadline_date', $validated) && $validated['deadline_date']) {
            $validated['deadline_date'] = Carbon::parse($validated['deadline_date'], 'Asia/Jakarta')->toDateString();
        }
        if (array_key_exists('deadline_date', $validated) && empty($validated['deadline_date'])) {
            $validated['deadline_time'] = null;
        }

        $subtask->update($validated);

        if ($request->has('is_completed')) {
            if ($subtask->is_completed) {
                $subtask->completed_at = now('Asia/Jakarta');
            } else {
                $subtask->completed_at = null;
            }
            $subtask->save();

            $this->logSubtaskProgress($task, $subtask);

            // Auto-complete parent if all children done
            if ($subtask->is_completed && $subtask->parent) {
                $this->checkAutoCompleteParent($subtask->parent);
            }

            // Auto-complete task if all root subtasks done
            $this->checkAutoCompleteTask($task);
        }

        return response()->json([
            'success' => true,
            'message' => 'Subtask berhasil diperbarui',
            'data' => $subtask->fresh(),
        ]);
    }

    public function toggle(Request $request, Task $task, Subtask $subtask): JsonResponse
    {
        $this->authorizeTask($request, $task);
        $this->authorizeSubtask($request, $task, $subtask);
        $subtask->is_completed = !$subtask->is_completed;
        $subtask->completed_at = $subtask->is_completed ? now('Asia/Jakarta') : null;
        $subtask->save();

        $this->logSubtaskProgress($task, $subtask);

        // Auto-complete parent if all children done
        if ($subtask->is_completed && $subtask->parent) {
            $this->checkAutoCompleteParent($subtask->parent);
        }

        // Auto-complete task if all root subtasks done
        $this->checkAutoCompleteTask($task);

        return response()->json([
            'success' => true,
            'message' => $subtask->is_completed ? 'Subtask ditandai selesai' : 'Subtask dikembalikan ke aktif',
            'data' => $subtask->fresh(),
        ]);
    }

    public function destroy(Request $request, Task $task, Subtask $subtask): JsonResponse
    {
        $this->authorizeTask($request, $task);
        $this->authorizeSubtask($request, $task, $subtask);
        $subtask->delete();
        return response()->json([
            'success' => true,
            'message' => 'Subtask berhasil dihapus',
            'data' => null,
        ]);
    }

    public function reorder(Request $request, Task $task): JsonResponse
    {
        $this->authorizeTask($request, $task);
        $validated = $request->validate([
            'items' => 'required|array',
            'items.*.id' => 'required|exists:subtasks,id',
            'items.*.order_index' => 'required|integer|min:0',
            'items.*.parent_id' => 'nullable|exists:subtasks,id',
        ]);

        DB::transaction(function () use ($validated, $task) {
            foreach ($validated['items'] as $item) {
                $subtask = Subtask::where('id', $item['id'])
                    ->where('task_id', $task->id)->firstOrFail();
                $subtask->update(['order_index' => $item['order_index']]);
            }
        });

        return response()->json(['success' => true, 'message' => 'Urutan subtask berhasil diperbarui']);
    }

    private function checkAutoCompleteParent(Subtask $subtask): void
    {
        if (!$subtask) return;

        $allChildren = $subtask->children;
        $completedChildren = $allChildren->where('is_completed', true)->count();

        if ($completedChildren === $allChildren->count() && !$subtask->is_completed) {
            $subtask->is_completed = true;
            $subtask->completed_at = now('Asia/Jakarta');
            $subtask->save();

            if ($subtask->parent) {
                $this->checkAutoCompleteParent($subtask->parent);
            }
        }
    }

    private function checkAutoCompleteTask(Task $task): void
    {
        $rootSubtasks = $task->subtasks()->whereNull('parent_id')->get();
        $total = $rootSubtasks->count();

        if ($total > 0) {
            $completed = $rootSubtasks->where('is_completed', true)->count();
            if ($completed === $total && $task->status !== 'done') {
                $task->status = 'done';
                $task->completed_at = now('Asia/Jakarta');
                $task->save();
                $this->activityService->log($task, 'status_changed', 'Status diubah ke Selesai (semua checklist selesai)', ['from' => 'in_progress', 'to' => 'done']);
            }
        }
    }

    private function logSubtaskProgress(Task $task, Subtask $subtask): void
    {
        $this->activityService->log(
            $task,
            $subtask->is_completed ? 'subtask_completed' : 'subtask_uncompleted',
            ($subtask->is_completed ? 'Checklist selesai: ' : 'Checklist dibuka kembali: ') . $subtask->title,
            ['subtask_id' => $subtask->id, 'subtask_title' => $subtask->title]
        );
    }
}