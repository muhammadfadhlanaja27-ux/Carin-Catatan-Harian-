# 01-dashboard-rekap.md — Dashboard Rekapan & Prioritas Tugas

Dokumen ini mendefinisikan spesifikasi fitur **Dashboard Rekapan (Harian – Mingguan – Bulanan) & Prioritas Tugas** pada aplikasi PWA **Carin**. Acuan global, *design system*, zona waktu (`Asia/Jakarta` / WIB), serta skema data merujuk pada `AGENTS.md` dan `SCHEMA_API.md` (`db_carin`).

---

## 1. Tujuan Fitur
Menyediakan halaman awal (Dashboard) yang ringkas dan cepat dibaca di layar **HP** maupun **laptop** agar dapat memantau:
- Status pengisian jurnal harian dan rekap aktivitas per periode (**Hari Ini**, **Minggu Ini**, **Bulan Ini**).
- Daftar tugas aktif (`status != 'done'`) yang diurutkan otomatis berdasarkan kedekatan *deadline*.
- Aksi cepat untuk menandai tugas selesai, mencatat progres ke jurnal, dan *export* rekap mingguan/bulanan ke Excel.

---

## 2. Komponen & Tampilan UI
Mengikuti palet warna hangat (`#F7F6F2` canvas, `#FFFFFF` dan `#EEF2EB` card, `#E6E4DD` border, `#1A2421` / `#222624` aksen utama) serta tata letak responsif:

1. **Tab Switcher Rentang Waktu (`Hari Ini` | `Minggu Ini` | `Bulan Ini`):**
   - Mengubah ringkasan statistik, daftar jurnal pada rentang tanggal terpilih, dan tombol *export* Excel tanpa memuat ulang seluruh aplikasi.
2. **Kartu Ringkasan Rekapan:**
   - **Hari Ini (`daily`):** Menampilkan indikator apakah jurnal hari ini sudah terisi atau belum, ringkasan entri jurnal hari ini, serta tombol pintas **"Isi Jurnal Sekarang"**.
   - **Minggu Ini (`weekly`):** Menampilkan jumlah hari aktif mengisi jurnal pada pekan berjalan (Senin–Minggu), jumlah entri jurnal, progres tugas selesai vs aktif, dan tombol **"Export Excel"**.
   - **Bulan Ini (`monthly`):** Menampilkan jumlah hari aktif, total entri jurnal, ringkasan aktivitas dalam bulan berjalan, dan tombol **"Export Excel"**.
3. **Daftar Tugas & Prioritas Deadline:**
   - Menampilkan tugas belum selesai (`status != 'done'`) yang sudah diurutkan otomatis berdasarkan sisa waktu *deadline*.
   - Setiap item tugas menampilkan: judul, *badge* urgensi/sisa hari, tanggal *deadline* (jika ada), *checkbox* untuk menandai selesai (`done`), dan tombol/tautan **"Catat Jurnal"** yang membuka form jurnal dengan `task_id` tugas tersebut terpilih.
   - Di layar HP, tampilkan ringkas dengan opsi melihat seluruh tugas aktif; di layar laptop, dapat disusun berdampingan dengan blok rekapan.
4. **Tab Daftar Aktivitas (`Daftar Tugas` | `Daftar Jurnal`) + Filter Bulan:**
   - Di bawah kartu rekapan terdapat *segmented tab switcher* untuk beralih antara **Daftar Tugas** dan **Daftar Jurnal**.
   - **Filter bulan** menggunakan format `YYYY-MM` dengan acuan zona waktu `Asia/Jakarta` (WIB), ditampilkan sebagai navigasi bulan (`<`, nama bulan, `>`) dengan tombol pintas **"Bulan Ini"**.
   - **Daftar Tugas:** menampilkan seluruh status tugas yang memiliki `deadline_date` pada bulan terpilih, ditambah tugas tanpa *deadline* (`deadline_date = NULL`) agar tugas terjadwal tetap terlihat.
   - **Daftar Jurnal:** menampilkan jurnal dengan `activity_date` pada bulan terpilih (rentang tanggal 1 sampai akhir bulan). Klik kartu jurnal membuka Pop-up Detail Jurnal (data lengkap, foto, dan unduhan); tombol Edit/Hapus tetap berjalan tanpa membuka detail.
   - Perubahan tab maupun bulan mereset posisi halaman ke `page = 1`.
   - Daftar mendukung pagination standar (`page`, `per_page` default `10`, maksimal `100`) dengan metadata `meta` dan navigasi halaman.

---

## 3. Aturan Logika & Perhitungan (WIB)
1. **Prioritas Otomatis Berdasarkan Deadline (`status != 'done'`):**
   - Hitung selisih hari `diff_days = deadline_date - today_wib`:
     - **Mendesak (`urgent`):** `deadline_date` tidak null dan `diff_days <= 2` (termasuk hari ini `0` dan terlewat `< 0`).
     - **Segera (`soon`):** `deadline_date` tidak null dan `3 <= diff_days <= 7`.
     - **Terjadwal (`scheduled`):** `deadline_date` null atau `diff_days > 7`.
   - Urutan tampil: `urgent` -> `soon` -> `scheduled`, kemudian `deadline_date ASC` (null di akhir), lalu `priority` (`high` -> `medium` -> `low`).
2. **Rentang Waktu Rekap:**
   - **Hari Ini:** `activity_date = today_wib`.
   - **Minggu Ini:** Senin s.d. Minggu pada pekan tanggal acuan (`date`, default `today_wib`).
   - **Bulan Ini:** Tanggal `1` s.d. akhir bulan pada bulan tanggal acuan.
3. **Export Excel (`.xlsx`):**
   - Tersedia untuk periode **Minggu Ini** dan **Bulan Ini** melalui `GET /api/v1/recaps/export?period=weekly|monthly&date=YYYY-MM-DD`.
   - Workbook terdiri dari 3 worksheet: **Ringkasan** (metadata periode/WIB, KPI rumus dinamis, rekap status tugas & tag, grafik pie/bar), **Jurnal** (riwayat logbook harian, tag, tugas tertaut, jumlah bukti foto, waktu input WIB, dan total), serta **Tugas** (judul, deskripsi, deadline tanggal & jam WIB, prioritas, status, progres checklist, perulangan, dan status sinkronisasi Google Calendar).
   - Data jurnal dan tugas hanya milik `user_id` yang sedang login; tugas ikut diekspor bila `deadline_date` berada pada periode atau `created_at` jatuh pada periode.
   - Styling mengikuti palet hangat Carin (`#1A2421` banner, `#5C7057` header tabel, `#EEF2EB` highlight/total, `#FAF9F6` zebra), freeze panes, auto-filter, conditional formatting status/prioritas, lebar kolom otomatis, dan page setup A4 Landscape (fit 1 halaman lebar).
4. **Filter Bulan pada Daftar Aktivitas (WIB):**
   - Bulan terpilih dihitung menggunakan `Asia/Jakarta`; bulan bawaan adalah bulan berjalan (`getTodayWibMonthString`).
   - **Daftar Jurnal:** gunakan parameter `from` = tanggal `1` dan `to` = tanggal akhir bulan terpilih pada `GET /api/v1/journals`.
   - **Daftar Tugas:** gunakan parameter `month` (`YYYY-MM`) pada `GET /api/v1/tasks`. Backend memfilter `deadline_date` di dalam rentang bulan dan tetap menyertakan tugas dengan `deadline_date = NULL`.
   - Pagination berlaku pada masing-masing tab dengan `per_page` bawaan `10`; perpindahan tab atau bulan mereset `page` ke `1`.

---

## 4. Endpoint API Terkait
> Seluruh endpoint memerlukan session login Google (`auth:sanctum`) dan hanya mengembalikan data milik `user_id` yang sedang login.

- `GET /api/v1/dashboard?period=daily|weekly|monthly&date=YYYY-MM-DD`
- `GET /api/v1/recaps/export?period=weekly|monthly&date=YYYY-MM-DD`
- `GET /api/v1/tasks?status=&urgency=&search=&month=YYYY-MM&page=&per_page=`
- `GET /api/v1/journals?from=YYYY-MM-DD&to=YYYY-MM-DD&page=&per_page=`
- `GET /api/v1/journal-attachments/{id}/file?download=0|1` (foto pada Pop-up Detail Jurnal)
- `PUT /api/v1/tasks/{id}` (untuk aksi cepat mengubah status tugas menjadi `done`)

---

## 5. Kriteria Selesai (Acceptance Criteria)
- Perpindahan tab `Hari Ini`, `Minggu Ini`, dan `Bulan Ini` memperbarui data rekap sesuai rentang tanggal WIB.
- Tugas yang jatuh tempo hari ini, sudah lewat *deadline*, atau bersisa `<= 2` hari selalu muncul paling atas pada daftar tugas prioritas di Dashboard.
- Menandai tugas selesai dari Dashboard langsung memperbarui daftar tugas aktif dan status progres.
- Tombol *export* Excel mengunduh file `.xlsx` sesuai periode mingguan atau bulanan yang dipilih, dengan 3 worksheet (Ringkasan, Jurnal, Tugas), styling hangat, freeze panes, auto-filter, conditional formatting, dan page setup A4 Landscape.
- Seluruh tanggal/jam pada workbook memakai zona waktu WIB dan hanya berisi data milik `user_id` yang login.
- Tab **Daftar Tugas** dan **Daftar Jurnal** dapat beralih tanpa memuat ulang seluruh aplikasi, dengan filter bulan WIB yang memengaruhi data daftar.
- Pagination pada kedua tab menggunakan `per_page` bawaan `10` dan mereset halaman ke `1` saat tab, bulan, atau ukuran halaman berubah.
- Tata letak tetap nyaman dan tidak terpotong di layar HP maupun laptop.
- Klik kartu jurnal pada tab **Daftar Jurnal** membuka Pop-up Detail Jurnal dengan foto yang dapat diperbesar/diunduh, tanpa mengubah pagination default `10` maupun filter bulan WIB.

---

## 6. Log Perubahan
- **v1.0:** Spesifikasi awal Dashboard Rekapan (Harian–Mingguan–Bulanan), prioritas otomatis *deadline*, dan *export* Excel untuk **Carin**.
- **v1.1:** Implementasi penuh backend REST API (`/api/v1/dashboard`, `/api/v1/recaps/export`, `PUT /api/v1/tasks/{id}`) dengan migrasi database `db_carin`, pengurutan otomatis urgensi deadline WIB, dan frontend PWA React + Tailwind CSS (switcher tab rekap, kartu rekap, dan daftar tugas prioritas).
- **v1.2:** Penambahan tab **Daftar Tugas / Daftar Jurnal** di Dashboard, filter bulan berbasis `Asia/Jakarta`, integrasi pagination (`per_page` default `10`, reset ke halaman `1` saat tab/bulan berubah), dukungan parameter `month` pada endpoint tugas, serta komponen `DashboardListSection`.
- **v1.3:** Penambahan animasi *stagger/entrance* GSAP pada daftar tugas/jurnal (maksimal 10 item, *dynamic import*, cleanup `gsap.context`), animasi Motion pada menu FAB, *toast*, dan tab rekap. Tidak ada perubahan alur data, pagination, maupun zona waktu.
- **v1.4:** Seluruh data Dashboard dibatasi `user_id` akun Google yang login; endpoint dilindungi `auth:sanctum`. Zona waktu WIB dan pagination default `10` tidak berubah.
- **v1.5:** Kartu jurnal pada tab **Daftar Jurnal** membuka Pop-up Detail Jurnal dengan foto (lightbox dan unduhan) memakai endpoint `GET /api/v1/journal-attachments/{id}/file`. Pagination default `10`, filter bulan WIB, dan alur edit/hapus tidak berubah.
- **v1.6:** Export Excel dirombak menjadi workbook 3 worksheet (Ringkasan, Jurnal, Tugas) memakai PhpSpreadsheet: metadata periode/WIB, KPI rumus dinamis, rekap status & tag, grafik, data jurnal lengkap dengan jumlah foto, data tugas lengkap dengan progres checklist/perulangan/Google Calendar, palet hangat, freeze panes, auto-filter, conditional formatting, lebar kolom otomatis, dan page setup A4 Landscape. Hanya data `user_id` yang login; zona waktu WIB tidak berubah.
