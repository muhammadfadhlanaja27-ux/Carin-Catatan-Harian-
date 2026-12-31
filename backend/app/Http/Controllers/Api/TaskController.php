<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\GoogleCalendarService;
use App\Services\RecurringTaskService;
use App\Services\TaskActivityService;
use App\Support\HtmlSanitizer;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TaskController extends Controller
{
    protected $googleCalendarService;

    protected $recurringTaskService;

    protected $activityService;

    public function __construct(GoogleCalendarService $googleCalendarService, RecurringTaskService $recurringTaskService, TaskActivityService $activityService)
    {
        $this->googleCalendarService = $googleCalendarService;
        $this->recurringTaskService = $recurringTaskService;
        $this->activityService = $activityService;
    }

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'nullable|in:todo,in_progress,done',
            'urgency' => 'nullable|in:urgent,soon,scheduled',
            'search' => 'nullable|string',
            'month' => 'nullable|date_format:Y-m',
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:1|max:100',
            'all' => 'nullable|in:true,false,1,0',
        ], [
            'per_page.min' => 'Ukuran halaman minimal 1.',
            'per_page.max' => 'Ukuran halaman maksimal 100.',
            'page.min' => 'Nomor halaman minimal 1.',
        ]);

        $status = $validated['status'] ?? null;
        $urgency = $validated['urgency'] ?? null;
        $search = $validated['search'] ?? null;
        $month = $validated['month'] ?? null;

        $todayWib = Carbon::now('Asia/Jakarta')->toDateString();

        $query = $request->user()->tasks()
            ->withCount('journals')
            ->withCount([
                'subtasks as subtasks_total',
                'subtasks as subtasks_completed' => function ($q) {
                    $q->where('is_completed', true);
                },
            ]);

        if ($status) {
            $query->where('status', $status);
        }

        if ($month) {
            // parse dengan hari eksplisit: createFromFormat('Y-m') mengambil hari
            // dari tanggal hari ini dan meluber ke bulan berikutnya saat tanggal 31.
            $monthStart = Carbon::parse($month.'-01', 'Asia/Jakarta')
                ->startOfMonth()
                ->toDateString();
            $monthEnd = Carbon::parse($month.'-01', 'Asia/Jakarta')
                ->endOfMonth()
                ->toDateString();

            $query->where(function ($q) use ($monthStart, $monthEnd) {
                $q->whereNull('deadline_date')
                    ->orWhereBetween('deadline_date', [$monthStart, $monthEnd]);
            });
        }

        if (! empty($search)) {
            $keyword = '%'.$search.'%';
            $query->where(function ($q) use ($keyword) {
                $q->where('title', 'like', $keyword)
                    ->orWhere('description', 'like', $keyword);
            });
        }

        $allTasks = $query->orderByUrgency($todayWib)->get();

        if ($urgency) {
            $allTasks = $allTasks->filter(fn ($task) => $task->urgency === $urgency)->values();
        }

        if ($request->boolean('all')) {
            return response()->json([
                'success' => true,
                'message' => 'Daftar tugas berhasil dimuat',
                'data' => $allTasks,
            ]);
        }

        $page = (int) ($validated['page'] ?? 1);
        $perPage = (int) ($validated['per_page'] ?? 10);
        $total = $allTasks->count();
        $lastPage = max(1, (int) ceil($total / $perPage));
        $items = $allTasks->forPage($page, $perPage)->values();
        $from = $items->isNotEmpty() ? (($page - 1) * $perPage) + 1 : null;
        $to = $items->isNotEmpty() ? min($total, (($page - 1) * $perPage) + $items->count()) : null;

        return response()->json([
            'success' => true,
            'message' => 'Daftar tugas berhasil dimuat',
            'data' => $items,
            'meta' => [
                'current_page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'last_page' => $lastPage,
                'from' => $from,
                'to' => $to,
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'required|string|max:200',
            'description' => 'nullable|string|max:30000',
            'deadline_date' => 'nullable|date',
            'deadline_time' => 'nullable|date_format:H:i',
            'priority' => 'nullable|in:low,medium,high',
            'status' => 'nullable|in:todo,in_progress,done',
            'is_recurring' => 'nullable|boolean',
            'recurrence_type' => 'nullable|in:daily,weekly,monthly,yearly',
            'recurrence_days' => 'nullable|array',
            'recurrence_days.*' => 'integer|min:0|max:6',
            'recurrence_end_date' => 'nullable|date',
            'subtasks' => 'nullable|array',
            'subtasks.*.title' => 'required|string|max:200',
            'subtasks.*.is_completed' => 'nullable|boolean',
            'subtasks.*.deadline_date' => 'nullable|date',
            'subtasks.*.deadline_time' => 'nullable|date_format:H:i',
        ], [
            'deadline_time.date_format' => 'Format jam deadline harus HH:MM (format 24 jam).',
            'subtasks.*.deadline_time.date_format' => 'Format jam selesai checklist harus HH:MM (format 24 jam).',
        ]);

        // Validasi: deadline_time hanya boleh diisi jika deadline_date terisi
        if (! empty($validated['deadline_time']) && empty($validated['deadline_date'])) {
            return response()->json([
                'success' => false,
                'message' => 'Tanggal deadline harus diisi terlebih dahulu sebelum menentukan jam deadline.',
            ], 422);
        }

        // Validasi recurring: wajib deadline_date dan recurrence_type jika is_recurring true
        if (! empty($validated['is_recurring']) && $validated['is_recurring']) {
            if (empty($validated['deadline_date'])) {
                return response()->json([
                    'success' => false,
                    'message' => 'Tugas berulang wajib memiliki tanggal deadline sebagai acuan perulangan.',
                ], 422);
            }
            if (empty($validated['recurrence_type'])) {
                return response()->json([
                    'success' => false,
                    'message' => 'Tipe perulangan wajib dipilih untuk tugas berulang.',
                ], 422);
            }
            if ($validated['recurrence_type'] === 'weekly' && empty($validated['recurrence_days'])) {
                return response()->json([
                    'success' => false,
                    'message' => 'Pilih minimal satu hari untuk perulangan mingguan.',
                ], 422);
            }
            if (! empty($validated['recurrence_end_date']) && $validated['recurrence_end_date'] < $validated['deadline_date']) {
                return response()->json([
                    'success' => false,
                    'message' => 'Tanggal akhir perulangan tidak boleh sebelum tanggal deadline.',
                ], 422);
            }
        }

        if (isset($validated['status']) && $validated['status'] === 'done') {
            $validated['completed_at'] = Carbon::now('Asia/Jakarta');
        }

        $subtasksInput = $validated['subtasks'] ?? [];
        unset($validated['subtasks']);

        if (array_key_exists('description', $validated)) {
            // Field opsional: editor kosong ("<p></p>") -> null.
            $validated['description'] = HtmlSanitizer::sanitizeOrNull($validated['description']);
        }

        $task = $request->user()->tasks()->create($validated);

        foreach ($subtasksInput as $index => $sub) {
            $task->subtasks()->create([
                'user_id' => $request->user()->id,
                'title' => trim($sub['title']),
                'is_completed' => ! empty($sub['is_completed']),
                'deadline_date' => ! empty($sub['deadline_date'])
                    ? Carbon::parse($sub['deadline_date'], 'Asia/Jakarta')->toDateString()
                    : null,
                'deadline_time' => ! empty($sub['deadline_date']) && ! empty($sub['deadline_time']) ? $sub['deadline_time'] : null,
                'order_index' => $index,
            ]);
        }

        $this->activityService->log($task, 'created', 'Tugas dibuat');

        // Generate instances untuk tugas berulang (30 hari ke depan)
        if ($task->is_recurring) {
            $start = Carbon::now('Asia/Jakarta')->startOfDay();
            $end = $start->copy()->addDays(30);
            $this->recurringTaskService->generateInstances($task, $start, $end);
        }

        // Sinkronisasi ke Google Calendar jika terhubung
        if ($this->googleCalendarService->isConnected($request->user())) {
            try {
                $eventId = $this->googleCalendarService->createEvent($request->user(), $task->fresh());
                if ($eventId) {
                    $task->update(['google_event_id' => $eventId]);
                    $this->activityService->log($task, 'google_synced', 'Tersinkron ke Google Calendar');
                }
            } catch (\Exception $e) {
                // Log error tapi jangan gagal kan pembuatan tugas
                \Log::warning('Gagal sinkronisasi tugas ke Google Calendar: '.$e->getMessage());
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Tugas berhasil dibuat',
            'data' => $task->fresh(),
        ], 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $task = $request->user()->tasks()
            ->with('journals.attachments:id,journal_id,file_path,caption')
            ->findOrFail($id);

        return response()->json([
            'success' => true,
            'message' => 'Detail tugas berhasil dimuat',
            'data' => $task,
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $task = $request->user()->tasks()->findOrFail($id);

        $oldStatus = $task->status;
        $oldDeadline = $task->deadline_date?->toDateString().'|'.$task->deadline_time;

        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:200',
            'description' => 'nullable|string|max:30000',
            'deadline_date' => 'nullable|date',
            'deadline_time' => 'nullable|date_format:H:i',
            'priority' => 'sometimes|in:low,medium,high',
            'status' => 'sometimes|in:todo,in_progress,done',
            'is_recurring' => 'nullable|boolean',
            'recurrence_type' => 'nullable|in:daily,weekly,monthly,yearly',
            'recurrence_days' => 'nullable|array',
            'recurrence_days.*' => 'integer|min:0|max:6',
            'recurrence_end_date' => 'nullable|date',
        ], [
            'deadline_time.date_format' => 'Format jam deadline harus HH:MM (format 24 jam).',
        ]);

        // Validasi: deadline_time hanya boleh diisi jika deadline_date terisi
        if (! empty($validated['deadline_time']) && empty($validated['deadline_date']) && ! $task->deadline_date) {
            return response()->json([
                'success' => false,
                'message' => 'Tanggal deadline harus diisi terlebih dahulu sebelum menentukan jam deadline.',
            ], 422);
        }

        // Validasi recurring saat update
        $willBeRecurring = ! empty($validated['is_recurring']) ? $validated['is_recurring'] : $task->is_recurring;
        $effectiveDeadline = $validated['deadline_date'] ?? $task->deadline_date;
        $effectiveType = $validated['recurrence_type'] ?? $task->recurrence_type;

        if ($willBeRecurring) {
            if (empty($effectiveDeadline)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Tugas berulang wajib memiliki tanggal deadline sebagai acuan perulangan.',
                ], 422);
            }
            if (empty($effectiveType)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Tipe perulangan wajib dipilih untuk tugas berulang.',
                ], 422);
            }
            $effectiveDays = $validated['recurrence_days'] ?? $task->recurrence_days;
            if ($effectiveType === 'weekly' && empty($effectiveDays)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Pilih minimal satu hari untuk perulangan mingguan.',
                ], 422);
            }
            $effectiveEndDate = $validated['recurrence_end_date'] ?? $task->recurrence_end_date;
            if (! empty($effectiveEndDate) && $effectiveEndDate < $effectiveDeadline) {
                return response()->json([
                    'success' => false,
                    'message' => 'Tanggal akhir perulangan tidak boleh sebelum tanggal deadline.',
                ], 422);
            }
        }

        if (array_key_exists('status', $validated)) {
            if ($validated['status'] === 'done' && $task->status !== 'done') {
                $validated['completed_at'] = Carbon::now('Asia/Jakarta');
            } elseif ($validated['status'] !== 'done' && $task->status === 'done') {
                $validated['completed_at'] = null;
            }
        }

        if (array_key_exists('description', $validated)) {
            $validated['description'] = HtmlSanitizer::sanitizeOrNull($validated['description']);
        }

        $task->update($validated);

        if (array_key_exists('status', $validated) && $validated['status'] !== $oldStatus) {
            $statusLabels = ['todo' => 'Belum Dimulai', 'in_progress' => 'Sedang Dikerjakan', 'done' => 'Selesai'];
            $this->activityService->log(
                $task,
                'status_changed',
                'Status diubah ke '.($statusLabels[$validated['status']] ?? $validated['status']),
                ['from' => $oldStatus, 'to' => $validated['status']]
            );
        }

        $newDeadline = $task->deadline_date?->toDateString().'|'.$task->deadline_time;
        if ((array_key_exists('deadline_date', $validated) || array_key_exists('deadline_time', $validated)) && $newDeadline !== $oldDeadline) {
            $task->update([
                'reminder_h1_sent_at' => null,
                'reminder_h2_sent_at' => null,
            ]);
            $this->activityService->log(
                $task,
                'deadline_changed',
                'Tenggat waktu diubah menjadi '.($task->deadline_date
                    ? Carbon::parse($task->deadline_date, 'Asia/Jakarta')->format('d M Y').($task->deadline_time ? ', '.$task->deadline_time.' WIB' : '')
                    : 'tanpa tenggat'),
                ['from' => $oldDeadline, 'to' => $newDeadline]
            );
        }

        // Jika pengaturan perulangan berubah, hapus instance lama dan generate ulang
        if (array_key_exists('is_recurring', $validated) || array_key_exists('recurrence_type', $validated) || array_key_exists('recurrence_days', $validated) || array_key_exists('recurrence_end_date', $validated)) {
            if ($task->is_recurring && ! $task->is_recurring_instance) {
                $task->recurrenceInstances()->delete();
                $start = Carbon::now('Asia/Jakarta')->startOfDay();
                $end = $start->copy()->addDays(30);
                $this->recurringTaskService->generateInstances($task->fresh(), $start, $end);
            }
        }

        // Sinkronisasi ke Google Calendar jika terhubung
        if ($this->googleCalendarService->isConnected($request->user())) {
            try {
                if ($task->google_event_id) {
                    $this->googleCalendarService->updateEvent($request->user(), $task->fresh());
                    $this->activityService->log($task, 'google_synced', 'Event Google Calendar diperbarui');
                } else {
                    $eventId = $this->googleCalendarService->createEvent($request->user(), $task->fresh());
                    if ($eventId) {
                        $task->update(['google_event_id' => $eventId]);
                        $this->activityService->log($task, 'google_synced', 'Tersinkron ke Google Calendar');
                    }
                }
            } catch (\Exception $e) {
                // Log error tapi jangan gagal kan pembaruan tugas
                \Log::warning('Gagal sinkronisasi tugas ke Google Calendar: '.$e->getMessage());
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Tugas berhasil diperbarui',
            'data' => $task->fresh(),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $task = $request->user()->tasks()->findOrFail($id);

        // Hapus event dari Google Calendar jika ada
        if ($this->googleCalendarService->isConnected($request->user()) && $task->google_event_id) {
            try {
                $this->googleCalendarService->deleteEvent($request->user(), $task->google_event_id);
            } catch (\Exception $e) {
                \Log::warning('Gagal menghapus event Google Calendar: '.$e->getMessage());
            }
        }

        $task->delete();

        return response()->json([
            'success' => true,
            'message' => 'Tugas berhasil dihapus',
            'data' => null,
        ]);
    }

    public function instances(Request $request, int $id): JsonResponse
    {
        $task = $request->user()->tasks()->findOrFail($id);

        if (! $task->is_recurring || $task->is_recurring_instance) {
            return response()->json([
                'success' => false,
                'message' => 'Tugas ini bukan tugas berulang induk.',
            ], 422);
        }

        $validated = $request->validate([
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:1|max:100',
        ]);

        $query = $task->recurrenceInstances();

        $page = (int) ($validated['page'] ?? 1);
        $perPage = (int) ($validated['per_page'] ?? 10);
        $total = $query->count();
        $lastPage = max(1, (int) ceil($total / $perPage));
        $items = $query->forPage($page, $perPage)->get();
        $from = $items->isNotEmpty() ? (($page - 1) * $perPage) + 1 : null;
        $to = $items->isNotEmpty() ? min($total, (($page - 1) * $perPage) + $items->count()) : null;

        return response()->json([
            'success' => true,
            'message' => 'Daftar instance tugas berulang berhasil dimuat',
            'data' => $items,
            'meta' => [
                'current_page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'last_page' => $lastPage,
                'from' => $from,
                'to' => $to,
            ],
        ]);
    }

    public function generateInstances(Request $request, int $id): JsonResponse
    {
        $task = $request->user()->tasks()->findOrFail($id);

        if (! $task->is_recurring || $task->is_recurring_instance) {
            return response()->json([
                'success' => false,
                'message' => 'Tugas ini bukan tugas berulang induk.',
            ], 422);
        }

        $start = Carbon::now('Asia/Jakarta')->startOfDay();
        $end = $start->copy()->addDays(30);
        $created = $this->recurringTaskService->generateInstances($task, $start, $end);

        return response()->json([
            'success' => true,
            'message' => 'Instance tugas berulang berhasil dibuat',
            'data' => [
                'generated' => count($created),
            ],
        ]);
    }
}
