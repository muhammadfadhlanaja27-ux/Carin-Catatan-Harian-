<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Journal;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Rap2hpoutre\FastExcel\FastExcel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class RecapExportController extends Controller
{
    public function export(Request $request)
    {
        $validated = $request->validate([
            'period' => 'required|in:weekly,monthly',
            'date' => 'nullable|date',
        ]);

        $period = $validated['period'];
        $baseDate = !empty($validated['date'])
            ? Carbon::parse($validated['date'], 'Asia/Jakarta')->startOfDay()
            : Carbon::now('Asia/Jakarta')->startOfDay();

        if ($period === 'weekly') {
            $startDate = $baseDate->copy()->startOfWeek(Carbon::MONDAY);
            $endDate = $baseDate->copy()->endOfWeek(Carbon::SUNDAY);
            $filename = 'rekap_jurnal_mingguan_' . $startDate->format('Ymd') . '_' . $endDate->format('Ymd') . '.xlsx';
        } else {
            $startDate = $baseDate->copy()->startOfMonth();
            $endDate = $baseDate->copy()->endOfMonth();
            $filename = 'rekap_jurnal_bulanan_' . $baseDate->format('Y_m') . '.xlsx';
        }

        $journals = Journal::with(['task:id,title', 'tags:id,name', 'attachments:id,journal_id'])
            ->whereBetween('activity_date', [$startDate->toDateString(), $endDate->toDateString()])
            ->orderBy('activity_date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $rows = $journals->map(function ($j, $index) {
            return [
                'No' => $index + 1,
                'Tanggal' => Carbon::parse($j->activity_date)->translatedFormat('d-m-Y'),
                'Judul Jurnal' => $j->title,
                'Rincian Aktivitas' => $j->description,
                'Tugas Terkait' => $j->task ? $j->task->title : '-',
                'Tag / Kategori' => $j->tags->pluck('name')->implode(', ') ?: '-',
                'Kendala' => $j->issue ?: '-',
                'Solusi' => $j->solution ?: '-',
                'Lampiran Bukti' => $j->attachments->count() . ' file',
            ];
        });

        // FastExcel download callback generator
        $response = (new FastExcel($rows))->download($filename);
        $response->headers->set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

        return $response;
    }
}
