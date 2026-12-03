<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'period' => 'nullable|in:daily,weekly,monthly',
            'date' => 'nullable|date',
        ]);

        $period = $validated['period'] ?? 'daily';
        $dateParam = $validated['date'] ?? null;
        $baseDate = $dateParam
            ? Carbon::parse($dateParam, 'Asia/Jakarta')->startOfDay()
            : Carbon::now('Asia/Jakarta')->startOfDay();

        $todayWib = Carbon::now('Asia/Jakarta')->toDateString();

        $user = $request->user();

        // 1. Data rekap periode terpilih
        $recap = match ($period) {
            'weekly' => $this->getWeeklyRecap($user, $baseDate),
            'monthly' => $this->getMonthlyRecap($user, $baseDate),
            default => $this->getDailyRecap($user, $baseDate),
        };

        // 2. Daftar tugas aktif prioritas (status != 'done')
        $priorityTasks = $user->tasks()
            ->where('status', '!=', 'done')
            ->withCount([
                'subtasks as subtasks_total',
                'subtasks as subtasks_completed' => function ($q) {
                    $q->where('is_completed', true);
                },
            ])
            ->orderByUrgency($todayWib)
            ->limit(10)
            ->get();

        // 3. Ringkasan umum progres tugas
        $totalActiveTasks = $user->tasks()->where('status', '!=', 'done')->count();
        $totalCompletedTasks = $user->tasks()->where('status', 'done')->count();

        return response()->json([
            'success' => true,
            'message' => 'Data dashboard berhasil dimuat',
            'data' => [
                'period' => $period,
                'reference_date' => $baseDate->toDateString(),
                'recap' => $recap,
                'priority_tasks' => $priorityTasks,
                'tasks_overview' => [
                    'active_count' => $totalActiveTasks,
                    'completed_count' => $totalCompletedTasks,
                    'total_count' => $totalActiveTasks + $totalCompletedTasks,
                ],
            ],
        ]);
    }

    private function getDailyRecap(User $user, Carbon $date): array
    {
        $dateStr = $date->toDateString();
        $journals = $user->journals()->with(['task:id,title', 'tags:id,name', 'attachments:id,journal_id,file_path,caption'])
            ->whereDate('activity_date', $dateStr)
            ->orderBy('id', 'desc')
            ->get();

        $hasJournal = $journals->isNotEmpty();
        $latestJournal = $journals->first();

        return [
            'type' => 'daily',
            'date' => $dateStr,
            'has_journal' => $hasJournal,
            'journal_count' => $journals->count(),
            'latest_journal' => $latestJournal,
            'journals' => $journals,
        ];
    }

    private function getWeeklyRecap(User $user, Carbon $date): array
    {
        $startOfWeek = $date->copy()->startOfWeek(Carbon::MONDAY);
        $endOfWeek = $date->copy()->endOfWeek(Carbon::SUNDAY);

        $journals = $user->journals()->with(['task:id,title', 'tags:id,name', 'attachments:id,journal_id,file_path,caption'])
            ->whereBetween('activity_date', [$startOfWeek->toDateString(), $endOfWeek->toDateString()])
            ->orderBy('activity_date', 'asc')
            ->get();

        $activeDays = $journals->pluck('activity_date')->map(fn($d) => Carbon::parse($d)->toDateString())->unique()->count();
        $totalAttachments = $journals->sum(fn($j) => $j->attachments->count());

        return [
            'type' => 'weekly',
            'start_date' => $startOfWeek->toDateString(),
            'end_date' => $endOfWeek->toDateString(),
            'label' => $startOfWeek->translatedFormat('d M') . ' – ' . $endOfWeek->translatedFormat('d M Y'),
            'active_days' => $activeDays,
            'target_days' => 5,
            'journal_count' => $journals->count(),
            'attachments_count' => $totalAttachments,
            'journals' => $journals,
        ];
    }

    private function getMonthlyRecap(User $user, Carbon $date): array
    {
        $startOfMonth = $date->copy()->startOfMonth();
        $endOfMonth = $date->copy()->endOfMonth();

        $journals = $user->journals()->with(['task:id,title', 'tags:id,name', 'attachments:id,journal_id,file_path,caption'])
            ->whereBetween('activity_date', [$startOfMonth->toDateString(), $endOfMonth->toDateString()])
            ->orderBy('activity_date', 'asc')
            ->get();

        $activeDays = $journals->pluck('activity_date')->map(fn($d) => Carbon::parse($d)->toDateString())->unique()->count();
        $totalAttachments = $journals->sum(fn($j) => $j->attachments->count());

        return [
            'type' => 'monthly',
            'start_date' => $startOfMonth->toDateString(),
            'end_date' => $endOfMonth->toDateString(),
            'label' => $date->translatedFormat('F Y'),
            'month_number' => (int) $date->format('m'),
            'year' => (int) $date->format('Y'),
            'active_days' => $activeDays,
            'journal_count' => $journals->count(),
            'attachments_count' => $totalAttachments,
            'journals' => $journals,
        ];
    }
}
