# 04-manajemen-tugas.md — Manajemen Tugas & Deadline

Dokumen ini mendefinisikan spesifikasi fitur **Manajemen Tugas & Deadline** pada aplikasi PWA **Carin**. Acuan global, *design system*, zona waktu (`Asia/Jakarta` / WIB), serta skema data merujuk pada `AGENTS.md` dan `SCHEMA_API.md` (`db_carin`).

---

## 1. Tujuan Fitur
Menyediakan ruang terpusat untuk mengelola seluruh tugas PKL beserta tenggat waktu (*deadline*), tingkat prioritas, dan status pengerjaan, serta menghubungkan progres tugas dengan catatan jurnal harian.

---

## 2. Komponen & Tampilan UI
Mengikuti *design system* **Carin** (`#F7F6F2` canvas, `#FFFFFF` dan `#EEF2EB` card, `#E6E4DD` border, `#1A2421` / `#222624` aksen utama):

1. **Form / Modal Tambah & Edit Tugas:**
   - **Judul Tugas (`title` — wajib):** Nama tugas yang jelas dan ringkas.
   - **Deskripsi (`description` — opsional):** Detail atau catatan tambahan tugas.
   - **Tanggal Deadline (`deadline_date` — opsional):** Pemilih tanggal batas waktu. Saat **membuat tugas baru**, tanggal yang sudah lewat tidak dapat dipilih. Saat **mengedit tugas** yang `deadline_date`-nya sudah lewat, tanggal lama tetap dipertahankan agar tugas lampau masih dapat diperbarui.
   - **Jam Deadline (`deadline_time` — opsional, format `HH:MM` WIB):** Pemilih jam batas waktu. Hanya boleh diisi jika `deadline_date` terisi.
   - **Prioritas (`priority` — wajib, default `medium`):** Pilihan `low`, `medium`, atau `high`.
     - **Status (`status` — wajib, default `todo`):** Pilihan `todo`, `in_progress`, atau `done`.
    - **Tugas Berulang (opsional):** Pengaktif `is_recurring`, pola perulangan (`daily` harian, `weekly` hari tertentu termasuk Senin–Jumat atau akhir pekan, `monthly` akhir bulan), dan tanggal berakhir perulangan opsional (`recurrence_end_date`, WIB). Tugas berulang wajib memiliki `deadline_date` sebagai acuan.
     - **Checklist / Subtask (opsional, saat Tambah & Edit Tugas):** Daftar checklist dengan tambah/hapus/centang. Pada mode **Tambah Tugas Baru**, item disimpan sementara di state form lalu dikirim sebagai array `subtasks` pada `POST /api/v1/tasks` sehingga langsung tersimpan bersama tugas. Setiap item checklist memiliki **Tanggal Selesai (`deadline_date`)** dan **Jam Selesai (`deadline_time` `HH:MM` WIB)** opsional (jam hanya jika tanggal terisi). Saat semua root subtask selesai, status tugas otomatis menjadi `done`.
 2. **Filter & Pengelompokan Daftar Tugas:**
   - Filter berdasarkan status (`Semua`, `Todo`, `In Progress`, `Done`) dan urgensi *deadline* (`Semua`, `Mendesak`, `Segera`, `Terjadwal`).
    - Setiap kartu/baris tugas menampilkan: judul, deskripsi singkat, tanggal *deadline* & sisa hari (termasuk jam jika tersedia), *badge* urgensi/prioritas, *badge* status, jumlah jurnal terkait (`journals_count`), progress checklist (`subtasks_completed/subtasks_total` + persentase) bila ada subtask, indikator sinkronisasi Google Calendar, aksi ubah status cepat / edit / hapus, dan tombol **"Catat Jurnal"** untuk membuat entri jurnal yang langsung tertaut ke tugas tersebut (`task_id`).
  3. **Modal Detail Tugas:**
    - Klik kartu/item tugas (di Jurnal & Tugas, Dashboard, maupun panel detail tanggal Kalender) membuka pop-up **Detail Tugas**, bukan langsung form edit.
    - Pop-up menampilkan judul, deskripsi, deadline (tanggal & jam WIB), prioritas, status, label perulangan (`recurrence_label`), progres checklist, serta daftar subtask yang bisa langsung dicentang/di-uncheck dan memperbarui progres tugas.
    - Tombol **"Edit"** di dalam pop-up membuka form Edit Tugas dengan data terisi otomatis.
    - **Activity Timeline** di bagian bawah pop-up: daftar vertikal aktivitas tugas (5 terbaru + opsi "Lihat semua", dikelompokkan per tanggal, waktu tampil `HH.MM WIB`). Log otomatis (`system`: dibuat, status berubah, progres checklist, deadline diubah, sinkron Google Calendar) dibedakan halus dari catatan progres manual (`manual_note`) yang dapat ditambahkan lewat input singkat dan dihapus bila salah ketik (hanya milik sendiri). Mengikuti `docs/design/DESIGN.md`, mobile-first dan desktop. Endpoint daftar tugas tidak memuat timeline sehingga pagination default `10` tidak terpengaruh.
    - **Foto Terkait:** menampilkan foto dari lampiran jurnal yang tertaut ke tugas (`journals.task_id → journal_attachments`) sebagai grid thumbnail responsif (2 kolom di HP, 3 kolom di desktop) beserta caption singkat. Klik thumbnail membuka **lightbox** penuh (Motion; Lens hanya di perangkat pointer halus dan bukan reduced-motion) dengan tombol **Unduh**. Setiap thumbnail juga memiliki tombol unduh cepat. Nama file unduhan bersih: `bukti-<slug-judul-tugas>-<YYYY-MM-DD>-<id>.<ext>` (tanggal jurnal, WIB). Foto diambil melalui endpoint terautentikasi sehingga tetap terisolasi per `user_id` dan bekerja baik di localhost maupun IP LAN. Seksi hanya tampil bila tugas memiliki jurnal berfoto. Bila sebuah foto gagal dimuat, thumbnail menampilkan placeholder "Gagal dimuat" dan lightbox menampilkan pesan "Foto gagal dimuat" tanpa memutus alur modal.

---

## 3. Aturan Logika & Perhitungan (WIB)
1. **Status & Waktu Selesai:**
   - Status yang didukung: `todo`, `in_progress`, dan `done`.
   - Saat status diubah menjadi `done`, `completed_at` diisi waktu saat ini (`Asia/Jakarta`); jika status dikembalikan dari `done` ke status lain, `completed_at` dikosongkan (`NULL`).
2. **Urgensi Deadline Otomatis (`status != 'done'`):**
   - Dihitung dari selisih hari `diff_days = deadline_date - today_wib`:
     - **Mendesak (`urgent`):** `deadline_date` tidak null dan `diff_days <= 2` (termasuk hari ini `0` dan terlewat `< 0`).
     - **Segera (`soon`):** `deadline_date` tidak null dan `3 <= diff_days <= 7`.
     - **Terjadwal (`scheduled`):** `deadline_date` null atau `diff_days > 7`.
   - **Pengurutan Tertiary:** Jika `deadline_date` sama, urutkan berdasarkan `deadline_time ASC` (NULL di akhir/diperlakukan akhir hari `23:59`), kemudian `priority` (`high` -> `medium` -> `low`).
3. **Relasi ke Jurnal Harian:**
   - Tugas dapat ditautkan pada satu atau beberapa entri jurnal (`journals.task_id`).
   - Jika tugas dihapus, entri jurnal yang sudah tertaut tetap tersimpan dan nilai `task_id` pada jurnal tersebut menjadi `NULL` (`ON DELETE SET NULL`).
 4. **Subtask / Checklist & Progres:**
    - Subtask dapat nested via `parent_id`; penghapusan subtask menghapus turunannya (`ON DELETE CASCADE`).
    - Progres dihitung dari seluruh subtask: `subtasks_completed / subtasks_total`.
    - Jika semua root subtask selesai dan tugas belum `done`, status tugas otomatis menjadi `done` dengan `completed_at` WIB.
     - Tugas tanpa subtask tetap berfungsi normal (tanpa progress bar).
     - Setiap subtask dapat memiliki target `deadline_date` (WIB) dan `deadline_time` (`HH:MM` WIB, hanya jika tanggal terisi); info target ditampilkan di daftar checklist dan pop-up Detail Tugas serta dicantumkan pada deskripsi event Google Calendar.
     - Setiap subtask dapat memiliki target `deadline_date` (WIB) dan `deadline_time` (`HH:MM` WIB, hanya jika tanggal terisi); info target ditampilkan di daftar checklist dan pop-up Detail Tugas serta dicantumkan pada deskripsi event Google Calendar.
     - Setiap subtask dapat memiliki target `deadline_date` (WIB) dan `deadline_time` (`HH:MM` WIB, hanya jika tanggal terisi); info target ditampilkan di daftar checklist dan pop-up Detail Tugas serta dicantumkan pada deskripsi event Google Calendar.
 5. **Integrasi Google Calendar (Opsional):**
    - Tugas dengan `deadline_date` (dan opsional `deadline_time`) disinkronkan ke Google Calendar sebagai event.
    - Jika tugas memiliki subtask, deskripsi event memuat daftar checklist (`☐`/`☑`) tanpa memecah menjadi banyak event.
   - Tugas dengan `deadline_time`: event berdurasi dengan `timeZone: 'Asia/Jakarta'`.
   - Tugas tanpa `deadline_time` (hanya `deadline_date`): event all-day (`start.date` / `end.date`).
   - Saat status berubah ke `done`, event Google Calendar ditandai `[SELESAI]` pada judul.
   - Event Google Calendar memakai `reminders.useDefault = false` dengan overrides popup **1440 menit (H-1)** dan **120 menit (2 jam)** sebelum tenggat; `sync-all` memperbarui event lama agar ikut memiliki overrides (lihat `07-notifikasi-pengingat.md`).
   - Sinkronisasi otomatis saat CRUD tugas; toleransi kegagalan (operasi DB tetap berhasil, sinkron async dengan *graceful error handling*).
   - Tombol sinkronisasi manual tersedia untuk tugas yang gagal tersinkron.
 6. **Pengingat Web Push Deadline (WIB):**
    - Tugas dengan `status != 'done'` dan `deadline_date` terisi mendapat pengingat Web Push pada **H-1** (24 jam sebelum tenggat) dan **2 jam** sebelum tenggat.
    - `deadlineAt` = `deadline_date + deadline_time`; jika tanpa `deadline_time`, dianggap **23:59 WIB** (H-1 = hari sebelumnya 23:59,2 jam = 21:59).
    - Pengiriman berjalan lewat scheduler Laravel setiap menit dengan perhitungan `Asia/Jakarta`, jendela toleransi ±5 menit, dan penanda `tasks.reminder_h1_sent_at` / `tasks.reminder_h2_sent_at` agar tidak terkirim berulang.
    - Marker di-reset saat `deadline_date`/`deadline_time` berubah. Preferensi H-1 &2 jam serta izin Web Push diatur dari halaman Profil.

---

## 4. Endpoint API Terkait
> Seluruh endpoint memerlukan session login Google (`auth:sanctum`) dan hanya mengakses tugas milik `user_id` yang sedang login. Token Google Calendar yang dipakai juga token milik user tersebut.

- `GET /api/v1/tasks?status=&urgency=&search=&month=YYYY-MM&page=&per_page=`
- `POST /api/v1/tasks`
- `PUT /api/v1/tasks/{id}`
- `DELETE /api/v1/tasks/{id}`
- `GET /api/v1/tasks/{task}/subtasks`
 - `POST /api/v1/tasks` dengan `subtasks[]` (`title` wajib, `is_completed`/`deadline_date`/`deadline_time` opsional) untuk membuat checklist bersamaan dengan tugas baru
 - `POST /api/v1/tasks/{task}/subtasks` (`title`, `parent_id` opsional, `order_index` opsional, `deadline_date` opsional, `deadline_time` opsional)
- `PUT /api/v1/tasks/{task}/subtasks/{subtask}`
- `POST /api/v1/tasks/{task}/subtasks/{subtask}/toggle`
- `POST /api/v1/tasks/{task}/subtasks/reorder`
 - `DELETE /api/v1/tasks/{task}/subtasks/{subtask}`
 - `GET /api/v1/tasks/{task}/activities?limit=5|all`
 - `POST /api/v1/tasks/{task}/activities` (`description` wajib, maks 255)
  - `DELETE /api/v1/tasks/{task}/activities/{activity}` (hanya `manual_note` milik sendiri)
- `GET /api/v1/task-attachments/{id}/file?download=0|1` (inline preview / unduh foto jurnal terkait; hanya milik user yang login)

**Catatan Filter Bulan:** Parameter `month` (`YYYY-MM`, acuan `Asia/Jakarta`) memfilter tugas yang memiliki `deadline_date` di dalam bulan tersebut. Tugas dengan `deadline_date = NULL` tetap disertakan agar tugas terjadwal tidak hilang dari daftar.

**Catatan Pagination:** Endpoint daftar tugas mendukung parameter `page` (default `1`) dan `per_page` (default `10`, maksimal `100`). Respons mengandung metadata pagination di `meta` (`current_page`, `per_page`, `total`, `last_page`, `from`, `to`). Mengubah filter atau ukuran halaman akan mereset halaman ke `1`.

---

## 5. Kriteria Selesai (Acceptance Criteria)
- Tugas baru dapat dibuat dengan judul wajib serta tanggal *deadline*, prioritas, dan status opsional/bawaan.
- Perubahan status ke `done` mengisi `completed_at` dan memperbarui tampilan daftar tugas aktif di Dashboard.
- Filter status dan urgensi *deadline* bekerja sesuai aturan zona waktu `Asia/Jakarta`.
- Tombol **"Catat Jurnal"** pada tugas membuka form jurnal dengan tugas tersebut otomatis terpilih.
- Penghapusan tugas tidak menghapus riwayat jurnal yang pernah menautkannya.
- Tugas aktif menerima pengingat Web Push H-1 dan2 jam sebelum tenggat, sekali per jenis, tanpa duplikat.
- Event Google Calendar tugas memiliki popup reminder1440 &120 menit, termasuk event lama setelah sinkronisasi ulang.

---

## 6. Log Perubahan
- **v1.0:** Spesifikasi awal Manajemen Tugas & Deadline (CRUD tugas, status `todo`/`in_progress`/`done`, urgensi *deadline* otomatis, filter, dan tautan ke jurnal harian) untuk **Carin**.
- **v1.1:** Implementasi penuh backend REST API (`/api/v1/tasks` dengan filter `status`, `urgency`, dan `search`), pengurutan prioritas otomatis WIB (`urgent` -> `soon` -> `scheduled`, `deadline_date ASC`, `priority`), integrasi `completed_at`, cascade `ON DELETE SET NULL`, dan frontend React PWA (`TaskListView`, `TaskFilterBar`, `TaskCardFull`, `TaskFormModal`) terintegrasi pada subtab Jurnal & Tugas.
- **v1.2:** Penambahan fitur pagination dengan selector `per_page` (default 10, min 1, max 100), metadata respons standar, navigasi halaman, dan auto-reset ke halaman 1 saat filter atau ukuran halaman berubah.
- **v1.3:** Penambahan jam deadline opsional (`deadline_time` format `HH:MM` WIB) dengan validasi bergantung pada `deadline_date`, pengurutan tertier `deadline_time ASC` (NULL di akhir), serta integrasi Google Calendar (OAuth 2.0, sinkronisasi event tugas ke Google Calendar, `timeZone: 'Asia/Jakarta'`, toleransi kegagalan sinkron, tombol sinkronisasi manual).
- **v1.4:** Input tanggal deadline dinonaktifkan untuk tanggal lewat, tugas di kalender bisa diklik untuk diedit (membuka form edit dengan data terisi), perbaikan sinkronisasi Google Calendar (refresh token otomatis, timezone Asia/Jakarta konsisten, error handling per item).
- **v1.5:** Penambahan parameter filter `month` (`YYYY-MM`, WIB) pada `GET /api/v1/tasks` untuk daftar tugas per bulan di Dashboard; tugas tanpa deadline tetap ditampilkan. Filter terintegrasi dengan pagination dan reset halaman ke `1` saat bulan berubah.
- **v1.6:** Modal tambah/edit tugas memakai Motion dan *stagger* daftar tugas memakai GSAP. Logika status, urgensi, deadline WIB, filter, dan pagination tidak berubah.
- **v1.7:** Transisi CSS kartu tugas dipersempit ke `transition-colors` agar tidak bertabrakan dengan GSAP. Modal tugas mengunci scroll halaman dan mengembalikan fokus saat ditutup.
- **v1.8:** Pembatasan tanggal lampau pada input *deadline* hanya berlaku saat membuat tugas baru. Saat mengedit tugas dengan *deadline* lampau, tanggal lama dipertahankan (tidak memicu *range underflow*) dan jam *deadline* tidak ikut terhapus.
- **v1.9:** Tugas dibatasi per `user_id`; sinkronisasi Google Calendar memakai token user yang login. Google Calendar otomatis terhubung setelah login, tanpa tombol hubungkan terpisah. Pagination default `10` dan WIB tidak berubah.
 - **v2.0:** Penambahan Subtask/Checklist nested pada tugas: tabel `subtasks`, endpoint `/tasks/{task}/subtasks*`, auto-complete tugas saat semua root subtask selesai, checklist di deskripsi event Google Calendar, UI checklist pada modal edit tugas dan progress bar pada kartu tugas (mobile-first & desktop).
 - **v2.1:** Form tugas berulang (aktif, pola harian/hari kerja/akhir pekan/hari tertentu/akhir bulan, tanggal berakhir WIB) pada modal Tambah & Edit Tugas; pop-up Detail Tugas saat kartu tugas diklik (Jurnal & Tugas, Dashboard, Kalender) dengan checklist yang bisa dicentang langsung dan tombol Edit. Pagination default 10, filter bulan, dan sinkronisasi Google Calendar tidak berubah.
 - **v2.2:** Activity Timeline pada pop-up Detail Tugas — tabel `task_activities`, log otomatis (`system`) saat tugas dibuat/status berubah/progres subtask berubah/deadline diubah/sinkron Google Calendar, catatan progres manual (`manual_note`) yang bisa ditambah dan dihapus, tampil 5 terbaru + "Lihat semua" dengan waktu `HH.MM WIB`. Pagination default 10 dan zona waktu `Asia/Jakarta` tidak berubah.
  - **v2.3:** Checklist tersedia juga pada mode Tambah Tugas Baru (state lokal, dikirim sebagai `subtasks[]` saat `POST /tasks`) serta kolom `deadline_date`/`deadline_time` (WIB) pada setiap subtask dengan input Tanggal & Jam Selesai opsional; target selesai tampil di Detail Tugas dan ikut di deskripsi event Google Calendar.
  - **v2.4:** Foto Terkait pada pop-up Detail Tugas — thumbnail dari lampiran jurnal yang tertaut (`journals.task_id`), lightbox dengan Lens (desktop pointer halus), tombol unduh di thumbnail dan lightbox, serta endpoint terautentikasi `GET /api/v1/task-attachments/{id}/file?download=0|1` dengan nama file bersih. Isolasi `user_id`, pagination default `10`, dan zona waktu `Asia/Jakarta` tidak berubah.
  - **v2.5:** Pengingat deadline tugas: Web Push H-1 &2 jam via scheduler WIB dengan marker `reminder_h1_sent_at`/`reminder_h2_sent_at` (reset saat deadline berubah; tanpa jam dianggap23:59 WIB), serta Google Calendar `reminders.overrides` popup1440/120 menit dengan backfill saat `sync-all`. Isolasi `user_id`, pagination default `10`, dan WIB tidak berubah.
