<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use PhpOffice\PhpSpreadsheet\Reader\Xlsx;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;
use Tests\TestCase;

class RecapExportTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Sanctum::actingAs($this->user);
    }

    public function test_export_monthly_workbook_has_three_wib_sheets_and_owner_data_only(): void
    {
        $journal = $this->user->journals()->create([
            'activity_date' => '2026-12-04',
            'title' => 'Jurnal User Sendiri',
            'description' => 'Rincian',
        ]);
        $journal->tags()->create(['name' => 'Backend', 'slug' => 'backend']);
        $task = $this->user->tasks()->create([
            'title' => 'Tugas User Sendiri',
            'deadline_date' => '2026-12-10',
            'deadline_time' => '17:00',
            'priority' => 'high',
            'status' => 'todo',
        ]);

        $other = User::factory()->create();
        $other->journals()->create([
            'activity_date' => '2026-12-05',
            'title' => 'Jurnal User Lain',
            'description' => 'Tidak boleh ikut',
        ]);
        $other->tasks()->create([
            'title' => 'Tugas User Lain',
            'deadline_date' => '2026-12-11',
        ]);

        $response = $this->get('/api/v1/recaps/export?period=monthly&date=2026-12-04');

        $response->assertOk();
        $this->assertStringContainsString('rekap_jurnal_bulanan_2026_12', $response->headers->get('content-disposition'));

        $reader = new Xlsx;
        $spreadsheet = $reader->load($response->getFile()->getRealPath());

        $this->assertSame(['Ringkasan', 'Jurnal', 'Tugas'], $spreadsheet->getSheetNames());

        $ringkasan = $spreadsheet->getSheetByName('Ringkasan');
        $jurnalSheet = $spreadsheet->getSheetByName('Jurnal');
        $tugasSheet = $spreadsheet->getSheetByName('Tugas');

        $ringkasanText = $this->sheetText($ringkasan);
        $jurnalText = $this->sheetText($jurnalSheet);
        $tugasText = $this->sheetText($tugasSheet);

        $this->assertStringContainsString('CARIN', $ringkasanText);
        $this->assertStringContainsString('WIB', $ringkasanText);
        $this->assertStringContainsString('Jurnal User Sendiri', $jurnalText);
        $this->assertStringNotContainsString('Jurnal User Lain', $jurnalText);
        $this->assertStringContainsString('Tugas User Sendiri', $tugasText);
        $this->assertStringContainsString('17:00', $tugasText);
        $this->assertStringNotContainsString('Tugas User Lain', $tugasText);

        $this->assertStringContainsString('1A2421', (string) $ringkasan->getStyle('B2')->getFill()->getStartColor()->getARGB());
        $this->assertStringContainsString('COUNTA', (string) $ringkasan->getCell('B9')->getValue());

        $this->assertSame('A6', $jurnalSheet->getFreezePane());
        $this->assertSame('A5:H6', $jurnalSheet->getAutoFilter()->getRange());
        $this->assertNotEmpty($tugasSheet->getStyle('F6')->getConditionalStyles());
        $this->assertNotEmpty($tugasSheet->getStyle('G6')->getConditionalStyles());
        $this->assertSame('A6', $tugasSheet->getFreezePane());
        $this->assertSame('A5:K6', $tugasSheet->getAutoFilter()->getRange());

        foreach ([$ringkasan, $jurnalSheet, $tugasSheet] as $sheet) {
            $this->assertSame('landscape', $sheet->getPageSetup()->getOrientation());
            $this->assertSame(9, $sheet->getPageSetup()->getPaperSize());
            $this->assertSame(1, $sheet->getPageSetup()->getFitToWidth());
            $this->assertSame(0, $sheet->getPageSetup()->getFitToHeight());
        }

        $this->assertSame('dd-mmm-yyyy', $jurnalSheet->getCell('B6')->getStyle()->getNumberFormat()->getFormatCode());
        $this->assertStringContainsString('04', $jurnalSheet->getCell('B6')->getFormattedValue());
        $this->assertStringContainsString('WIB', (string) $jurnalSheet->getCell('H5')->getValue());
    }

    public function test_export_rejects_unknown_period(): void
    {
        $this->get('/api/v1/recaps/export?period=daily&date=2026-12-04')
            ->assertUnprocessable();
    }

    private function sheetText(Worksheet $sheet): string
    {
        $parts = [];
        foreach ($sheet->getCoordinates() as $coordinate) {
            $parts[] = (string) $sheet->getCell($coordinate)->getValue();
        }

        return implode(' ', $parts);
    }
}
