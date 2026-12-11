<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Carbon\Carbon;
use App\Support\HtmlSanitizer;
use Illuminate\Http\Request;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Chart\Chart;
use PhpOffice\PhpSpreadsheet\Chart\DataSeries;
use PhpOffice\PhpSpreadsheet\Chart\DataSeriesValues;
use PhpOffice\PhpSpreadsheet\Chart\PlotArea;
use PhpOffice\PhpSpreadsheet\Chart\Title;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Conditional;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Style\Style;
use PhpOffice\PhpSpreadsheet\Worksheet\PageSetup;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class RecapExportController extends Controller
{
    private const DARK_HEADER = '1A2421';

    private const SAGE_ACCENT = '5C7057';

    private const LIGHT_SAGE = 'EEF2EB';

    private const ZEBRA_FILL = 'FAF9F6';

    private const WHITE = 'FFFFFF';

    private const BORDER_COLOR = 'D6D3C9';

    private const TEXT_DARK = '1A2421';

    private const TEXT_MUTED = '5A6561';

    private const GREEN_FILL = 'E3F1E8';

    private const GREEN_TEXT = '1E5631';

    private const AMBER_FILL = 'FDF3D7';

    private const AMBER_TEXT = '7A5200';

    private const RED_FILL = 'FCE8E6';

    private const RED_TEXT = '8C1D18';

    private const GRAY_FILL = 'ECEEEB';

    private const GRAY_TEXT = '444B48';

    public function export(Request $request)
    {
        $validated = $request->validate([
            'period' => 'required|in:weekly,monthly',
            'date' => 'nullable|date',
        ]);

        $period = $validated['period'];
        $baseDate = ! empty($validated['date'])
            ? Carbon::parse($validated['date'], 'Asia/Jakarta')->startOfDay()
            : Carbon::now('Asia/Jakarta')->startOfDay();

        if ($period === 'weekly') {
            $startDate = $baseDate->copy()->startOfWeek(Carbon::MONDAY);
            $endDate = $baseDate->copy()->endOfWeek(Carbon::SUNDAY);
            $periodLabel = 'Mingguan ('.$startDate->format('d M Y').' - '.$endDate->format('d M Y').')';
            $filename = 'rekap_jurnal_mingguan_'.$startDate->format('Ymd').'_'.$endDate->format('Ymd').'.xlsx';
        } else {
            $startDate = $baseDate->copy()->startOfMonth();
            $endDate = $baseDate->copy()->endOfMonth();
            $periodLabel = 'Bulanan ('.$startDate->translatedFormat('F Y').')';
            $filename = 'rekap_jurnal_bulanan_'.$baseDate->format('Y_m').'.xlsx';
        }

        $user = $request->user();

        $journals = $user->journals()->with(['task:id,title', 'tags:id,name', 'attachments:id,journal_id'])
            ->whereBetween('activity_date', [$startDate->toDateString(), $endDate->toDateString()])
            ->orderBy('activity_date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $startUtc = $startDate->copy()->utc();
        $endUtc = $endDate->copy()->utc();

        $tasks = $user->tasks()
            ->withCount([
                'subtasks as subtasks_total',
                'subtasks as subtasks_completed' => fn ($q) => $q->where('is_completed', true),
            ])
            ->where(function ($q) use ($startDate, $endDate, $startUtc, $endUtc) {
                $q->whereBetween('deadline_date', [$startDate->toDateString(), $endDate->toDateString()])
                    ->orWhereBetween('created_at', [$startUtc, $endUtc]);
            })
            ->orderBy('deadline_date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $jurnalRows = $this->buildJurnalRows($journals);
        $tugasRows = $this->buildTugasRows($tasks);
        $tagCounts = $this->countTags($journals);
        $jurnalEnd = max(6, 5 + count($jurnalRows));
        $tugasEnd = max(6, 5 + count($tugasRows));

        $spreadsheet = new Spreadsheet;
        $ringkasan = $spreadsheet->getActiveSheet();
        $ringkasan->setTitle('Ringkasan');
        $jurnalSheet = $spreadsheet->createSheet();
        $jurnalSheet->setTitle('Jurnal');
        $tugasSheet = $spreadsheet->createSheet();
        $tugasSheet->setTitle('Tugas');

        $this->buildRingkasan(
            $ringkasan,
            $user,
            $periodLabel,
            $baseDate,
            $jurnalEnd,
            $tugasEnd,
            $tagCounts,
            count($jurnalRows)
        );
        $this->buildJurnalSheet($jurnalSheet, $jurnalRows, $jurnalEnd);
        $this->buildTugasSheet($tugasSheet, $tugasRows, $tugasEnd);

        foreach ([$ringkasan, $jurnalSheet, $tugasSheet] as $sheet) {
            $this->applyPageSetup($sheet);
        }

        $writer = new Xlsx($spreadsheet);
        $path = tempnam(sys_get_temp_dir(), 'carin_export_');
        $writer->save($path);
        $spreadsheet->disconnectWorksheets();

        return response()->download($path, $filename, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ])->deleteFileAfterSend(true);
    }

    private function buildJurnalRows($journals): array
    {
        $rows = [];

        foreach ($journals as $index => $journal) {
            $rows[] = [
                $index + 1,
                Carbon::parse($journal->activity_date),
                $journal->title,
                HtmlSanitizer::toText($journal->description),
                $journal->tags->pluck('name')->implode(', ') ?: '-',
                $journal->task?->title ?: '-',
                $journal->attachments->count(),
                Carbon::parse($journal->created_at)->timezone('Asia/Jakarta')->format('d M Y, H:i'),
            ];
        }

        return $rows;
    }

    private function buildTugasRows($tasks): array
    {
        $statusLabels = ['todo' => 'Belum Dimulai', 'in_progress' => 'Sedang Dikerjakan', 'done' => 'Selesai'];
        $priorityLabels = ['high' => 'Tinggi', 'medium' => 'Sedang', 'low' => 'Rendah'];
        $rows = [];

        foreach ($tasks as $index => $task) {
            $total = (int) ($task->subtasks_total ?? 0);
            $completed = (int) ($task->subtasks_completed ?? 0);
            $progress = $total > 0
                ? $completed / $total
                : ($task->status === 'done' ? 1.0 : 0.0);

            $rows[] = [
                $index + 1,
                $task->title,
                HtmlSanitizer::toText($task->description) ?: '-',
                $task->deadline_date ? Carbon::parse($task->deadline_date) : null,
                $task->deadline_time ?: '-',
                $priorityLabels[$task->priority] ?? $task->priority,
                $statusLabels[$task->status] ?? $task->status,
                $total > 0 ? $completed.' / '.$total : '-',
                $progress,
                $task->recurrence_label ?: 'Tidak',
                $task->google_event_id ? 'Tersinkron' : 'Belum',
            ];
        }

        return $rows;
    }

    private function countTags($journals): array
    {
        $counts = [];

        foreach ($journals as $journal) {
            foreach ($journal->tags as $tag) {
                $counts[$tag->name] = ($counts[$tag->name] ?? 0) + 1;
            }
        }

        arsort($counts);

        return $counts;
    }

    private function buildRingkasan(
        Worksheet $ws,
        $user,
        string $periodLabel,
        Carbon $baseDate,
        int $jurnalEnd,
        int $tugasEnd,
        array $tagCounts,
        int $journalCount
    ): void {
        $exportedAt = Carbon::now('Asia/Jakarta')->format('d M Y, H:i').' WIB';

        $ws->mergeCells('B2:I2');
        $ws->setCellValue('B2', 'CARIN — LAPORAN AKTIVITAS HARIAN & PROGRES TUGAS');
        $ws->getStyle('B2:I2')->applyFromArray($this->bannerStyle(16, true));
        $ws->getRowDimension(2)->setRowHeight(32);

        $ws->mergeCells('B3:I3');
        $ws->setCellValue('B3', 'Periode Laporan: '.$periodLabel.'  |  Zona Waktu: WIB (Asia/Jakarta)');
        $ws->getStyle('B3:I3')->applyFromArray($this->bannerStyle(10, false, true));
        $ws->getRowDimension(3)->setRowHeight(20);

        $metadata = [
            ['Nama Pengguna', $user->name ?: $user->email, 'Tanggal Ekspor', $exportedAt],
            ['Periode Laporan', $periodLabel, 'Zona Waktu', 'WIB (Asia/Jakarta)'],
        ];

        foreach ($metadata as $index => $pair) {
            $row = 5 + $index;
            $ws->getRowDimension($row)->setRowHeight(22);
            $ws->mergeCells("B{$row}:C{$row}");
            $ws->mergeCells("D{$row}:E{$row}");
            $ws->mergeCells("F{$row}:G{$row}");
            $ws->mergeCells("H{$row}:I{$row}");
            $ws->setCellValue("B{$row}", $pair[0]);
            $ws->setCellValue("D{$row}", $pair[1]);
            $ws->setCellValue("F{$row}", $pair[2]);
            $ws->setCellValue("H{$row}", $pair[3]);

            $ws->getStyle("B{$row}:C{$row}")->applyFromArray($this->metaLabelStyle());
            $ws->getStyle("D{$row}:E{$row}")->applyFromArray($this->metaValueStyle());
            $ws->getStyle("F{$row}:G{$row}")->applyFromArray($this->metaLabelStyle());
            $ws->getStyle("H{$row}:I{$row}")->applyFromArray($this->metaValueStyle());
        }

        $ws->getRowDimension(8)->setRowHeight(18);
        $ws->getRowDimension(9)->setRowHeight(30);

        $kpis = [
            ['B', 'C', 'TOTAL JURNAL TERCATAT', '=COUNTA(Jurnal!$B$6:$B$jurnalEnd)', '#,##0'],
            ['D', 'E', 'TOTAL TUGAS', '=COUNTA(Tugas!$B$6:$B$tugasEnd)', '#,##0'],
            ['F', 'G', 'TUGAS SELESAI', '=COUNTIF(Tugas!$G$6:$G$tugasEnd,"Selesai")', '#,##0'],
            ['H', 'I', 'RATA-RATA PROGRES TUGAS', '=IFERROR(AVERAGE(Tugas!$I$6:$I$tugasEnd),0)', '0%'],
        ];

        foreach ($kpis as [$startCol, $endCol, $label, $formula, $format]) {
            $ws->mergeCells("{$startCol}8:{$endCol}8");
            $ws->mergeCells("{$startCol}9:{$endCol}9");
            $ws->setCellValue("{$startCol}8", $label);
            $ws->setCellValue("{$startCol}9", $formula);
            $ws->getStyle("{$startCol}8:{$endCol}8")->applyFromArray($this->kpiLabelStyle());
            $ws->getStyle("{$startCol}9:{$endCol}9")->applyFromArray($this->kpiValueStyle());
            $ws->getStyle("{$startCol}9")->getNumberFormat()->setFormatCode($format);
        }

        $ws->mergeCells('B11:D11');
        $ws->setCellValue('B11', 'Rekap Status Tugas');
        $ws->getStyle('B11:D11')->applyFromArray($this->sectionHeaderStyle());

        $ws->mergeCells('F11:I11');
        $ws->setCellValue('F11', 'Distribusi Jurnal per Tag Utama');
        $ws->getStyle('F11:I11')->applyFromArray($this->sectionHeaderStyle());

        $statusHeaders = ['Status Pengerjaan', 'Jumlah', 'Persentase'];
        $this->writeTableHeader($ws, 12, 2, $statusHeaders, [2, 3, 4]);

        $statusLabels = ['Belum Dimulai', 'Sedang Dikerjakan', 'Selesai'];
        foreach ($statusLabels as $offset => $status) {
            $row = 13 + $offset;
            $ws->setCellValue("B{$row}", $status);
            $ws->setCellValue("C{$row}", "=COUNTIF(Tugas!\$G\$6:\$G\$tugasEnd,\"{$status}\")");
            $ws->setCellValue("D{$row}", "=IFERROR(C{$row}/SUM(\$C\$13:\$C\$15),0)");
            $this->writeBodyRow($ws, $row, 2, [2, 3, 4], $offset % 2 === 1);
            $ws->getStyle("C{$row}")->getNumberFormat()->setFormatCode('#,##0');
            $ws->getStyle("D{$row}")->getNumberFormat()->setFormatCode('0.0%');
        }

        $ws->setCellValue('B16', 'Total');
        $ws->setCellValue('C16', '=SUM(C13:C15)');
        $ws->setCellValue('D16', '=SUM(D13:D15)');
        $this->writeTotalRow($ws, 16, [2, 3, 4]);
        $ws->getStyle('C16')->getNumberFormat()->setFormatCode('#,##0');
        $ws->getStyle('D16')->getNumberFormat()->setFormatCode('0.0%');

        $tagList = array_keys($tagCounts);
        $untagged = $journalCount - array_sum($tagCounts);
        if ($untagged > 0) {
            $tagList[] = 'Tanpa Tag';
        }
        $tagList = array_slice($tagList, 0, 8);

        $ws->mergeCells('F12:G12');
        $ws->setCellValue('F12', 'Kategori / Tag');
        $ws->setCellValue('H12', 'Jumlah Jurnal');
        $ws->setCellValue('I12', 'Persentase');
        foreach (['F12:G12', 'H12', 'I12'] as $range) {
            $ws->getStyle($range)->applyFromArray($this->tableHeaderStyle());
        }

        foreach ($tagList as $offset => $tag) {
            $row = 13 + $offset;
            $ws->mergeCells("F{$row}:G{$row}");
            $ws->setCellValue("F{$row}", $tag);
            $formula = $tag === 'Tanpa Tag'
                ? '=COUNTIF(Jurnal!$E$6:$E$'.$jurnalEnd.',"-")'
                : '=COUNTIF(Jurnal!$E$6:$E$'.$jurnalEnd.',"*'.$tag.'*")';
            $ws->setCellValue("H{$row}", $formula);
            $ws->setCellValue("I{$row}", "=IFERROR(H{$row}/SUM(\$H\$13:\$H\$".(12 + count($tagList)).'),0)');
            $this->writeBodyRow($ws, $row, 6, [6, 7, 8, 9], $offset % 2 === 1);
            $ws->getStyle("H{$row}")->getNumberFormat()->setFormatCode('#,##0');
            $ws->getStyle("I{$row}")->getNumberFormat()->setFormatCode('0.0%');
        }

        $tagTotalRow = 13 + count($tagList);
        $ws->mergeCells("F{$tagTotalRow}:G{$tagTotalRow}");
        $ws->setCellValue("F{$tagTotalRow}", 'Total');
        $ws->setCellValue("H{$tagTotalRow}", '=SUM(H13:H'.(12 + count($tagList)).')');
        $ws->setCellValue("I{$tagTotalRow}", '=SUM(I13:I'.(12 + count($tagList)).')');
        $this->writeTotalRow($ws, $tagTotalRow, [6, 7, 8, 9]);
        $ws->getStyle("H{$tagTotalRow}")->getNumberFormat()->setFormatCode('#,##0');
        $ws->getStyle("I{$tagTotalRow}")->getNumberFormat()->setFormatCode('0.0%');

        $this->addStatusChart($ws);
        $this->addTagChart($ws, count($tagList));

        $widths = [1 => 3, 2 => 20, 3 => 14, 4 => 15, 5 => 15, 6 => 18, 7 => 14, 8 => 15, 9 => 15, 10 => 3];
        foreach ($widths as $column => $width) {
            $ws->getColumnDimension(Coordinate::stringFromColumnIndex($column))->setWidth($width);
        }
    }

    private function buildJurnalSheet(Worksheet $ws, array $rows, int $jurnalEnd): void
    {
        $ws->mergeCells('A1:H1');
        $ws->setCellValue('A1', 'CARIN — RIWAYAT JURNAL HARIAN & LOGBOOK');
        $ws->getStyle('A1:H1')->applyFromArray($this->bannerStyle(16, true));
        $ws->getRowDimension(1)->setRowHeight(30);

        $ws->mergeCells('A2:H2');
        $ws->setCellValue('A2', 'Catatan aktivitas harian, tag kategori, tugas tertaut, dan bukti dokumentasi (WIB / Asia/Jakarta)');
        $ws->getStyle('A2:H2')->applyFromArray($this->bannerStyle(10, false, true));
        $ws->getRowDimension(2)->setRowHeight(20);

        $ws->setCellValue('A4', 'Total Jurnal:');
        $ws->setCellValue('B4', "=COUNTA(B6:B{$jurnalEnd})");
        $ws->setCellValue('D4', 'Total Bukti Foto:');
        $ws->setCellValue('E4', "=SUM(G6:G{$jurnalEnd})");
        $ws->getStyle('A4:H4')->applyFromArray($this->summaryStripStyle());
        $ws->getStyle('B4')->getNumberFormat()->setFormatCode('#,##0');
        $ws->getStyle('E4')->getNumberFormat()->setFormatCode('#,##0');

        $headers = ['No', 'Tanggal (WIB)', 'Judul Aktivitas', 'Catatan / Rincian Kegiatan', 'Tag', 'Tugas Tertaut', 'Jumlah Foto', 'Waktu Input (WIB)'];
        $this->writeTableHeader($ws, 5, 1, $headers, [1, 2, 7, 8]);
        $ws->getRowDimension(5)->setRowHeight(25);

        foreach ($rows as $offset => $row) {
            $excelRow = 6 + $offset;
            foreach ($row as $columnIndex => $value) {
                $ws->setCellValue([$columnIndex + 1, $excelRow], $value);
            }
            $this->writeBodyRow($ws, $excelRow, 1, [1, 2, 7, 8], $offset % 2 === 1, 34);
            $ws->getStyle("B{$excelRow}")->getNumberFormat()->setFormatCode('dd-mmm-yyyy');
            $ws->getStyle("G{$excelRow}")->getNumberFormat()->setFormatCode('#,##0');
        }

        $totalRow = $jurnalEnd + 1;
        $ws->mergeCells("A{$totalRow}:F{$totalRow}");
        $ws->setCellValue("A{$totalRow}", 'TOTAL DOKUMENTASI FOTO');
        $ws->setCellValue("G{$totalRow}", "=SUM(G6:G{$jurnalEnd})");
        $this->writeTotalRow($ws, $totalRow, [1, 2, 3, 4, 5, 6, 7, 8]);
        $ws->getStyle("G{$totalRow}")->getNumberFormat()->setFormatCode('#,##0');

        $ws->freezePane('A6');
        $ws->setAutoFilter('A5:H'.max(5, $jurnalEnd));

        $caps = [1 => 6, 2 => 15, 3 => 30, 4 => 46, 5 => 22, 6 => 22, 7 => 13, 8 => 20];
        $this->setColumnWidths($ws, $headers, $rows, $caps);
    }

    private function buildTugasSheet(Worksheet $ws, array $rows, int $tugasEnd): void
    {
        $ws->mergeCells('A1:K1');
        $ws->setCellValue('A1', 'CARIN — DAFTAR TUGAS, SUBTASK & PROGRES PENGERJAAN');
        $ws->getStyle('A1:K1')->applyFromArray($this->bannerStyle(16, true));
        $ws->getRowDimension(1)->setRowHeight(30);

        $ws->mergeCells('A2:K2');
        $ws->setCellValue('A2', 'Pemantauan tenggat waktu (WIB), prioritas, perulangan otomatis, dan persentase penyelesaian checklist');
        $ws->getStyle('A2:K2')->applyFromArray($this->bannerStyle(10, false, true));
        $ws->getRowDimension(2)->setRowHeight(20);

        $ws->setCellValue('A4', 'Selesai:');
        $ws->setCellValue('B4', "=COUNTIF(G6:G{$tugasEnd},\"Selesai\")");
        $ws->setCellValue('D4', 'Berjalan:');
        $ws->setCellValue('E4', "=COUNTIF(G6:G{$tugasEnd},\"Sedang Dikerjakan\")");
        $ws->setCellValue('G4', 'Rata-rata Progres:');
        $ws->setCellValue('I4', "=IFERROR(AVERAGE(I6:I{$tugasEnd}),0)");
        $ws->getStyle('A4:K4')->applyFromArray($this->summaryStripStyle());
        $ws->getStyle('I4')->getNumberFormat()->setFormatCode('0%');

        $headers = ['No', 'Judul Tugas', 'Deskripsi', 'Tanggal Deadline', 'Jam (WIB)', 'Prioritas', 'Status', 'Checklist (Selesai/Total)', 'Progres', 'Perulangan', 'Google Cal'];
        $this->writeTableHeader($ws, 5, 1, $headers, [1, 4, 5, 6, 7, 8, 9, 10, 11]);
        $ws->getRowDimension(5)->setRowHeight(25);

        foreach ($rows as $offset => $row) {
            $excelRow = 6 + $offset;
            foreach ($row as $columnIndex => $value) {
                $ws->setCellValue([$columnIndex + 1, $excelRow], $value);
            }
            $this->writeBodyRow($ws, $excelRow, 1, [1, 4, 5, 6, 7, 8, 9, 10, 11], $offset % 2 === 1, 30);
            $ws->getStyle("D{$excelRow}")->getNumberFormat()->setFormatCode('dd-mmm-yyyy');
            $ws->getStyle("I{$excelRow}")->getNumberFormat()->setFormatCode('0%');
        }

        $totalRow = $tugasEnd + 1;
        $ws->mergeCells("A{$totalRow}:H{$totalRow}");
        $ws->setCellValue("A{$totalRow}", 'RATA-RATA PENYELESAIAN TUGAS');
        $ws->setCellValue("I{$totalRow}", "=IFERROR(AVERAGE(I6:I{$tugasEnd}),0)");
        $this->writeTotalRow($ws, $totalRow, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
        $ws->getStyle("I{$totalRow}")->getNumberFormat()->setFormatCode('0%');

        $this->addTugasConditionalFormatting($ws, $tugasEnd);

        $ws->freezePane('A6');
        $ws->setAutoFilter('A5:K'.max(5, $tugasEnd));

        $caps = [1 => 6, 2 => 26, 3 => 38, 4 => 16, 5 => 12, 6 => 13, 7 => 19, 8 => 20, 9 => 12, 10 => 15, 11 => 14];
        $this->setColumnWidths($ws, $headers, $rows, $caps);
    }

    private function addStatusChart(Worksheet $ws): void
    {
        $values = new DataSeriesValues(DataSeriesValues::DATASERIES_TYPE_NUMBER, "'Ringkasan'!\$C\$13:\$C\$15", '#,##0', 3);
        $categories = new DataSeriesValues(DataSeriesValues::DATASERIES_TYPE_STRING, "'Ringkasan'!\$B\$13:\$B\$15", null, 3);
        $series = new DataSeries(DataSeries::TYPE_PIECHART, null, [1], [$values], [$categories], [$values]);

        $chart = new Chart('statusChart', new Title('Proporsi Status Tugas'));
        $chart->setPlotArea(new PlotArea(null, [$series]));
        $chart->setRenderedWidth(13.5);
        $chart->setRenderedHeight(7.5);
        $ws->addChart($chart);
        $chart->setTopLeftCell('B18');
    }

    private function addTagChart(Worksheet $ws, int $tagCount): void
    {
        $lastRow = 12 + max(1, $tagCount);
        $values = new DataSeriesValues(DataSeriesValues::DATASERIES_TYPE_NUMBER, "'Ringkasan'!\$H\$13:\$H\$".$lastRow, '#,##0', max(1, $tagCount));
        $categories = new DataSeriesValues(DataSeriesValues::DATASERIES_TYPE_STRING, "'Ringkasan'!\$F\$13:\$F\$".$lastRow, null, max(1, $tagCount));
        $series = new DataSeries(DataSeries::TYPE_BARCHART, DataSeries::GROUPING_CLUSTERED, [1], [$values], [$categories], [$values]);

        $chart = new Chart('tagChart', new Title('Aktivitas Jurnal per Tag'));
        $chart->setPlotArea(new PlotArea(null, [$series]));
        $chart->setYAxisLabel(new Title('Jumlah'));
        $chart->setRenderedWidth(15.5);
        $chart->setRenderedHeight(7.5);
        $ws->addChart($chart);
        $chart->setTopLeftCell('F18');
    }

    private function addTugasConditionalFormatting(Worksheet $ws, int $tugasEnd): void
    {
        $priorityRules = [
            $this->conditionalEqual('Tinggi', self::RED_FILL, self::RED_TEXT),
            $this->conditionalEqual('Sedang', self::AMBER_FILL, self::AMBER_TEXT),
            $this->conditionalEqual('Rendah', self::GREEN_FILL, self::GREEN_TEXT),
        ];
        $statusRules = [
            $this->conditionalEqual('Selesai', self::GREEN_FILL, self::GREEN_TEXT),
            $this->conditionalEqual('Sedang Dikerjakan', self::AMBER_FILL, self::AMBER_TEXT),
            $this->conditionalEqual('Belum Dimulai', self::GRAY_FILL, self::GRAY_TEXT),
        ];

        $ws->getStyle("F6:F{$tugasEnd}")->setConditionalStyles($priorityRules);
        $ws->getStyle("G6:G{$tugasEnd}")->setConditionalStyles($statusRules);
    }

    private function conditionalEqual(string $value, string $fillColor, string $fontColor): Conditional
    {
        $conditional = (new Conditional)
            ->setConditionType(Conditional::CONDITION_CELLIS)
            ->setOperatorType(Conditional::OPERATOR_EQUAL)
            ->setConditions('"'.$value.'"');

        $style = new Style(false, true);
        $style->getFill()->setFillType(Fill::FILL_SOLID);
        $style->getFill()->getStartColor()->setARGB('FF'.$fillColor);
        $style->getFont()->setName('Calibri')->setSize(10)->setBold(true);
        $style->getFont()->getColor()->setARGB('FF'.$fontColor);
        $conditional->setStyle($style);

        return $conditional;
    }

    private function applyPageSetup(Worksheet $ws): void
    {
        $ws->getPageSetup()
            ->setOrientation(PageSetup::ORIENTATION_LANDSCAPE)
            ->setPaperSize(PageSetup::PAPERSIZE_A4)
            ->setFitToWidth(1)
            ->setFitToHeight(0)
            ->setFitToPage(true);
        $ws->setPrintGridlines(true);
    }

    private function bannerStyle(int $size, bool $bold, bool $italic = false): array
    {
        return [
            'font' => [
                'name' => 'Calibri',
                'size' => $size,
                'bold' => $bold,
                'italic' => $italic,
                'color' => ['rgb' => self::WHITE],
            ],
            'fill' => [
                'fillType' => Fill::FILL_SOLID,
                'startColor' => ['rgb' => self::DARK_HEADER],
            ],
            'alignment' => [
                'horizontal' => Alignment::HORIZONTAL_LEFT,
                'vertical' => Alignment::VERTICAL_CENTER,
                'indent' => 1,
            ],
        ];
    }

    private function metaLabelStyle(): array
    {
        return [
            'font' => ['name' => 'Calibri', 'size' => 10, 'bold' => true, 'color' => ['rgb' => self::TEXT_DARK]],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => self::LIGHT_SAGE]],
            'borders' => $this->thinBorders(),
            'alignment' => ['vertical' => Alignment::VERTICAL_CENTER, 'indent' => 1],
        ];
    }

    private function metaValueStyle(): array
    {
        return [
            'font' => ['name' => 'Calibri', 'size' => 10, 'color' => ['rgb' => self::TEXT_DARK]],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => self::WHITE]],
            'borders' => $this->thinBorders(),
            'alignment' => ['vertical' => Alignment::VERTICAL_CENTER, 'indent' => 1],
        ];
    }

    private function kpiLabelStyle(): array
    {
        return [
            'font' => ['name' => 'Calibri', 'size' => 9, 'bold' => true, 'color' => ['rgb' => self::TEXT_MUTED]],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => self::LIGHT_SAGE]],
            'borders' => $this->thinBorders(),
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER, 'vertical' => Alignment::VERTICAL_CENTER],
        ];
    }

    private function kpiValueStyle(): array
    {
        return [
            'font' => ['name' => 'Calibri', 'size' => 18, 'bold' => true, 'color' => ['rgb' => self::DARK_HEADER]],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => self::LIGHT_SAGE]],
            'borders' => $this->thinBorders(),
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER, 'vertical' => Alignment::VERTICAL_CENTER],
        ];
    }

    private function sectionHeaderStyle(): array
    {
        return [
            'font' => ['name' => 'Calibri', 'size' => 11, 'bold' => true, 'color' => ['rgb' => self::DARK_HEADER]],
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_LEFT, 'vertical' => Alignment::VERTICAL_CENTER],
        ];
    }

    private function summaryStripStyle(): array
    {
        return [
            'font' => ['name' => 'Calibri', 'size' => 10, 'bold' => true, 'color' => ['rgb' => self::TEXT_DARK]],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => self::LIGHT_SAGE]],
            'borders' => $this->thinBorders(),
            'alignment' => ['vertical' => Alignment::VERTICAL_CENTER, 'indent' => 1],
        ];
    }

    private function tableHeaderStyle(): array
    {
        return [
            'font' => ['name' => 'Calibri', 'size' => 10, 'bold' => true, 'color' => ['rgb' => self::WHITE]],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => self::SAGE_ACCENT]],
            'borders' => $this->thinBorders(),
            'alignment' => [
                'horizontal' => Alignment::HORIZONTAL_CENTER,
                'vertical' => Alignment::VERTICAL_CENTER,
                'wrapText' => true,
            ],
        ];
    }

    private function bodyStyle(bool $zebra, bool $bold = false, ?int $height = null): array
    {
        return [
            'font' => ['name' => 'Calibri', 'size' => 10, 'bold' => $bold, 'color' => ['rgb' => self::TEXT_DARK]],
            'fill' => [
                'fillType' => Fill::FILL_SOLID,
                'startColor' => ['rgb' => $zebra ? self::ZEBRA_FILL : self::WHITE],
            ],
            'borders' => $this->thinBorders(),
            'alignment' => [
                'vertical' => Alignment::VERTICAL_CENTER,
                'wrapText' => true,
                'indent' => 1,
            ],
        ];
    }

    private function totalStyle(): array
    {
        return [
            'font' => ['name' => 'Calibri', 'size' => 10, 'bold' => true, 'color' => ['rgb' => self::TEXT_DARK]],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => self::LIGHT_SAGE]],
            'borders' => $this->thinBorders(),
            'alignment' => ['vertical' => Alignment::VERTICAL_CENTER, 'indent' => 1],
        ];
    }

    private function thinBorders(): array
    {
        $border = [
            'borderStyle' => Border::BORDER_THIN,
            'color' => ['rgb' => self::BORDER_COLOR],
        ];

        return [
            'allBorders' => $border,
            'left' => $border,
            'right' => $border,
            'top' => $border,
            'bottom' => $border,
        ];
    }

    private function writeTableHeader(Worksheet $ws, int $row, int $startColumn, array $headers, array $centerColumns): void
    {
        foreach ($headers as $offset => $header) {
            $column = $startColumn + $offset;
            $coordinate = Coordinate::stringFromColumnIndex($column).$row;
            $ws->setCellValue($coordinate, $header);
            $style = $this->tableHeaderStyle();
            if (! in_array($column, $centerColumns, true)) {
                $style['alignment']['horizontal'] = Alignment::HORIZONTAL_LEFT;
                $style['alignment']['indent'] = 1;
            }
            $ws->getStyle($coordinate)->applyFromArray($style);
        }
    }

    private function writeBodyRow(Worksheet $ws, int $row, int $startColumn, array $allColumns, bool $zebra, ?int $height = null): void
    {
        foreach ($allColumns as $column) {
            $coordinate = Coordinate::stringFromColumnIndex($column).$row;
            $style = $this->bodyStyle($zebra);
            if (! in_array($column, [1, 2, 7, 8, 9, 10, 11], true)) {
                $style['alignment']['horizontal'] = Alignment::HORIZONTAL_LEFT;
            } else {
                $style['alignment']['horizontal'] = Alignment::HORIZONTAL_CENTER;
                $style['alignment']['indent'] = 0;
            }
            $ws->getStyle($coordinate)->applyFromArray($style);
        }
        if ($height !== null) {
            $ws->getRowDimension($row)->setRowHeight($height);
        }
    }

    private function writeTotalRow(Worksheet $ws, int $row, array $columns): void
    {
        foreach ($columns as $column) {
            $coordinate = Coordinate::stringFromColumnIndex($column).$row;
            $ws->getStyle($coordinate)->applyFromArray($this->totalStyle());
        }
        $ws->getRowDimension($row)->setRowHeight(24);
    }

    private function setColumnWidths(Worksheet $ws, array $headers, array $rows, array $caps): void
    {
        foreach ($headers as $offset => $header) {
            $column = $offset + 1;
            $max = strlen((string) $header);
            foreach ($rows as $row) {
                $value = $row[$offset] ?? '';
                if ($value instanceof \DateTimeInterface) {
                    $value = $value->format('d M Y');
                }
                $max = max($max, strlen((string) $value));
            }
            $cap = $caps[$column] ?? 40;
            $ws->getColumnDimension(Coordinate::stringFromColumnIndex($column))
                ->setWidth(min($cap, max(8, $max + 2)));
        }
    }
}
