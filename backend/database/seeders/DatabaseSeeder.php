<?php

namespace Database\Seeders;

use App\Models\Journal;
use App\Models\JournalAttachment;
use App\Models\Tag;
use App\Models\Task;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $today = Carbon::now('Asia/Jakarta');

        $tagFrontend = Tag::firstOrCreate(['name' => 'Frontend'], ['slug' => 'frontend']);
        $tagBackend = Tag::firstOrCreate(['name' => 'Backend'], ['slug' => 'backend']);
        $tagMeeting = Tag::firstOrCreate(['name' => 'Meeting'], ['slug' => 'meeting']);
        $tagDebugging = Tag::firstOrCreate(['name' => 'Debugging'], ['slug' => 'debugging']);
        $tagDokumentasi = Tag::firstOrCreate(['name' => 'Dokumentasi'], ['slug' => 'dokumentasi']);

        // Tasks
        $task1 = Task::create([
            'title' => 'Finalisasi Halaman Rekap Absensi',
            'description' => 'Selesaikan komponen tabel rekap dan filter tanggal pada frontend.',
            'deadline_date' => $today->copy()->addDays(1)->toDateString(),
            'priority' => 'high',
            'status' => 'in_progress',
        ]);

        $task2 = Task::create([
            'title' => 'Revisi Endpoint Ekspor PDF',
            'description' => 'Optimasi query dan penyesuaian header tabel PDF di backend.',
            'deadline_date' => $today->copy()->addDays(2)->toDateString(),
            'priority' => 'high',
            'status' => 'todo',
        ]);

        $task3 = Task::create([
            'title' => 'Presentasi Progres Sprint 3',
            'description' => 'Siapkan slide demo fitur dan ringkasan kendala selama sprint 3.',
            'deadline_date' => $today->copy()->addDays(5)->toDateString(),
            'priority' => 'medium',
            'status' => 'todo',
        ]);

        $task4 = Task::create([
            'title' => 'Penyusunan Draf Laporan Akhir PKL',
            'description' => 'Tulis bab 3 dan lampirkan bukti foto kegiatan PKL.',
            'deadline_date' => $today->copy()->addDays(13)->toDateString(),
            'priority' => 'low',
            'status' => 'todo',
        ]);

        // Jurnal hari ini
        $journal1 = Journal::create([
            'task_id' => $task1->id,
            'activity_date' => $today->toDateString(),
            'title' => 'Integrasi API Presensi & Perbaikan Validasi Form',
            'description' => 'Menghubungkan form input rekap dengan endpoint backend serta menambahkan debounce pada search input.',
            'issue' => 'Response data terlalu besar saat memuat seluruh riwayat.',
            'solution' => 'Menambahkan parameter pagination per 15 baris data.',
        ]);
        $journal1->tags()->attach([$tagFrontend->id, $tagDebugging->id]);

        // Jurnal beberapa hari lalu dalam minggu/bulan ini
        $journal2 = Journal::create([
            'task_id' => $task2->id,
            'activity_date' => $today->copy()->subDays(2)->toDateString(),
            'title' => 'Refactoring Model dan Routing API',
            'description' => 'Merapikan controller task dan endpoint dashboard agar lebih modular.',
            'issue' => null,
            'solution' => null,
        ]);
        $journal2->tags()->attach([$tagBackend->id]);

        $journal3 = Journal::create([
            'task_id' => null,
            'activity_date' => $today->copy()->subDays(4)->toDateString(),
            'title' => 'Daily Standup & Evaluasi Desain UI',
            'description' => 'Sinkronisasi rancangan antarmuka modul kalender dan dashboard bersama mentor.',
            'issue' => null,
            'solution' => null,
        ]);
        $journal3->tags()->attach([$tagMeeting->id]);
    }
}
