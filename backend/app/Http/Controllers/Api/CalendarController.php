<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CustomHoliday;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CalendarController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'month' => ['nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
        ]);

        $user = $request->user();
        $todayWib = Carbon::now('Asia/Jakarta');
        $monthParam = $validated['month'] ?? $todayWib->format('Y-m');

        $startDate = Carbon::parse($monthParam . '-01', 'Asia/Jakarta')->startOfMonth();
        $endDate = $startDate->copy()->endOfMonth();

        // 1. Ambil seluruh jurnal dalam bulan ini
        $journals = $user->journals()->with([
            'task:id,title,status,priority',
            'tags:id,name,slug',
            'attachments:id,journal_id,file_path,caption',
        ])
            ->whereBetween('activity_date', [$startDate->toDateString(), $endDate->toDateString()])
            ->orderBy('activity_date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $journalsByDate = $journals->groupBy(function ($j) {
            return Carbon::parse($j->activity_date)->toDateString();
        });

        // 2. Ambil seluruh tugas dengan deadline_date dalam bulan ini
        $tasks = $user->tasks()->whereBetween('deadline_date', [$startDate->toDateString(), $endDate->toDateString()])
            ->orderBy('deadline_date', 'asc')
            ->get();

        $tasksByDate = $tasks->groupBy(function ($t) {
            return Carbon::parse($t->deadline_date)->toDateString();
        });

        // 3. Tanggal merah custom (libur kantor dkk) milik user ini
        $customDates = CustomHoliday::where('user_id', $user->id)
            ->whereBetween('date', [$startDate->toDateString(), $endDate->toDateString()])
            ->pluck('date')
            ->flip()
            ->all();

        // 4. Susun data kalender untuk setiap hari dalam bulan tersebut
        $daysData = [];
        $current = $startDate->copy();

        while ($current->lte($endDate)) {
            $dateStr = $current->toDateString();
            $dayJournals = $journalsByDate->get($dateStr, collect());
            $dayTasks = $tasksByDate->get($dateStr, collect());

            $daysData[$dateStr] = [
                'date' => $dateStr,
                'day_of_month' => (int) $current->format('j'),
                'day_of_week' => (int) $current->isoFormat('E'), // 1 = Senin, 7 = Minggu
                'is_weekend' => $current->isWeekend(),
                'is_custom_holiday' => isset($customDates[$dateStr]),
                'has_journal' => $dayJournals->isNotEmpty(),
                'journal_count' => $dayJournals->count(),
                'journals' => $dayJournals->values(),
                'deadlines' => $dayTasks->values(),
            ];

            $current->addDay();
        }

        return response()->json([
            'success' => true,
            'message' => 'Data kalender berhasil dimuat',
            'data' => [
                'month' => $monthParam,
                'label' => $startDate->translatedFormat('F Y'),
                'today' => $todayWib->toDateString(),
                'days' => $daysData,
            ],
        ]);
    }

    /**
     * Tandai/batalkan tanggal merah custom (libur kantor dkk) milik user.
     */
    public function toggleRedDate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'date' => ['required', 'date_format:Y-m-d'],
        ]);

        $user = $request->user();
        $existing = CustomHoliday::where('user_id', $user->id)
            ->where('date', $validated['date'])
            ->first();

        if ($existing) {
            $existing->delete();
            $marked = false;
        } else {
            CustomHoliday::create(['user_id' => $user->id, 'date' => $validated['date']]);
            $marked = true;
        }

        return response()->json([
            'success' => true,
            'message' => $marked ? 'Tanggal ditandai merah' : 'Penanda tanggal merah dihapus',
            'data' => ['date' => $validated['date'], 'is_custom_holiday' => $marked],
        ]);
    }
}
