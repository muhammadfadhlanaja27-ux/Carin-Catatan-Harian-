# 03-kalender.md — Kalender Interaktif

Dokumen ini mendefinisikan spesifikasi fitur **Kalender Interaktif** pada aplikasi PWA **Carin**. Acuan global, *design system*, zona waktu (`Asia/Jakarta` / WIB), serta skema data merujuk pada `AGENTS.md` dan `SCHEMA_API.md` (`db_carin`).

---

## 1. Tujuan Fitur
Menyediakan tampilan kalender bulanan yang membantu memantau konsistensi pengisian jurnal harian serta jadwal *deadline* tugas secara visual, sekaligus memudahkan pengisian jurnal pada tanggal tertentu.

---

## 2. Komponen & Tampilan UI
Mengikuti *design system* **Carin** (`#F7F6F2` canvas, `#FFFFFF` dan `#EEF2EB` card, `#E6E4DD` border, `#1A2421` / `#222624` aksen utama):

1. **Header Navigasi Bulan:**
   - Menampilkan bulan dan tahun aktif (dalam bahasa Indonesia, dengan zona waktu `Asia/Jakarta`), tombol navigasi bulan sebelumnya dan berikutnya, serta tombol pintas **"Hari Ini"** untuk kembali ke bulan/tanggal berjalan.
   - Indikator status integrasi Google Calendar (terhubung/terputus) mengikuti status akun yang login; login Google otomatis mengaktifkan Google Calendar. Aksi sinkronisasi manual dan pengelolaan koneksi tersedia di halaman Profil.
2. **Grid Kalender Bulanan:**
   - Menampilkan hari dalam sepekan (Senin s.d. Minggu) dan tanggal-tanggal pada bulan terpilih.
   - Menyorot tanggal yang sedang dipilih dan tanggal hari ini (`today_wib`).
   - **Indikator Visual pada Tanggal:**
      - **Tanggal merah (akhir pekan / libur nasional / cuti bersama):** Sabtu, Minggu, serta libur nasional dan cuti bersama Indonesia tampil dengan sel `#FFDAD6` dan angka `#93000A`; tooltip memuat nama liburnya. Daftar libur nasional/cuti bersama berasal dari `frontend/src/utils/holidays.js` (SKB 3 Menteri 2026 & 2027), akhir pekan dari `generateCalendarCells`. Gaya "hari kerja kosong" tidak dipakai pada tanggal merah, dan dots jurnal/deadline tetap tampil. Prioritas gaya: tanggal terpilih > penanda hari ini > merah.
      - **Sudah ada jurnal (`has_journal = true`):** Ditandai indikator titik/badge yang jelas bahwa catatan jurnal pada tanggal tersebut sudah terisi.
      - **Ada *deadline* tugas (`deadlines` tidak kosong):** Ditandai indikator titik/badge berbeda atau terpisah agar jadwal *deadline* mudah dikenali.
      - **Belum terisi jurnal:** Tanggal tanpa indikator jurnal (terutama pada hari kerja / tanggal yang sudah lewat atau sedang berjalan) tampil bersih sehingga mudah terlihat mana yang belum dicatat.
   - **Pemilihan Tanggal Lampau:** Tanggal yang sudah lewat dari hari ini (`today_wib`) **tetap dapat diklik/dipilih** untuk melihat jurnal dan *deadline* tugas pada tanggal tersebut (termasuk membuka/mengedit jurnal lampau). Pembatasan tanggal lampau **hanya** berlaku pada aksi penjadwalan/*deadline* tugas baru di form tugas, bukan pada navigasi riwayat Kalender.
3. **Panel / Modal Detail Tanggal Terpilih:**
   - Saat sebuah tanggal diklik, tampilkan ringkasan untuk tanggal tersebut:
      - Daftar entri jurnal pada tanggal tersebut (judul, tag, dan tautan untuk melihat detail). Klik item jurnal membuka **Pop-up Detail Jurnal** berisi data lengkap, foto (lightbox/unduh), serta tombol Edit; klik item tugas tetap membuka form edit tugas.
      - Daftar tugas dengan `deadline_date` pada tanggal tersebut (judul, status, prioritas, **jam deadline bila tersedia**).
      - **Klik pada item tugas membuka form edit tugas** dengan data terisi otomatis (judul, catatan, tanggal deadline, jam deadline, prioritas, status).
      - Tombol pintas **"Buat Jurnal Tanggal Ini"** yang mengarahkan ke form jurnal dengan `activity_date` terisi otomatis sesuai tanggal yang dipilih.
      - Tombol **"Tandai Tanggal Merah"** / **"Batalkan Tanggal Merah"** untuk tanggal merah custom (mis. libur kantor). Hanya tampil pada hari biasa yang bukan libur nasional (Sabtu, Minggu, dan libur nasional sudah merah). Setelah ditandai: sel tanggal jadi merah, indikator "hari kerja kosong" hilang, dan pengingat jurnal harian tidak dikirim pada tanggal tersebut. Data disimpan di tabel `custom_holidays` per `user_id` dan tercermin ulang saat data kalender dimuat ulang.

---

## 3. Aturan Logika & Perhitungan (WIB)
1. **Pengelompokan Data Bulanan:**
   - Seluruh pengelompokan tanggal pada bulan `YYYY-MM` mengacu pada zona waktu `Asia/Jakarta` (WIB).
   - Satu tanggal dapat memiliki lebih dari satu jurnal maupun lebih dari satu tugas yang jatuh tempo pada hari yang sama.
2. **Keterkaitan dengan Fitur Lain:**
   - Klik **"Buat Jurnal Tanggal Ini"** meneruskan tanggal terpilih (`YYYY-MM-DD`) ke Form Pencatatan Harian (`02-jurnal-harian.md`), termasuk untuk tanggal lampau (*backfill* jurnal).
   - Aturan "tanggal lampau tidak dapat dipilih" hanya diterapkan pada input tanggal *deadline* tugas baru (`04-manajemen-tugas.md`); Kalender tetap membuka data riwayat tanggal lampau untuk dibaca maupun diedit.
   - Menyimpan atau menghapus jurnal maupun mengubah *deadline* tugas pada Manajemen Tugas (`04-manajemen-tugas.md`) wajib tercermin saat data kalender dimuat ulang.
   - Event Google Calendar yang dibuat/diperbarui dari tugas memakai `reminders.overrides` popup **1440 menit (H-1)** dan **120 menit (2 jam)** sebelum tenggat (lihat `07-notifikasi-pengingat.md`).

---

## 4. Endpoint API Terkait
> Seluruh endpoint memerlukan session login Google (`auth:sanctum`) dan hanya memuat jurnal/tugas milik `user_id` yang sedang login.

- `GET /api/v1/calendar?month=YYYY-MM`
- `POST /api/v1/calendar/red-dates/toggle` (tandai/batalkan tanggal merah custom)
- `GET /api/v1/journal-attachments/{id}/file?download=0|1` (foto pada Pop-up Detail Jurnal)
- `GET /api/v1/auth/me` (status akun + koneksi Google Calendar)

---

## 5. Kriteria Selesai (Acceptance Criteria)
- Navigasi antarbulan berjalan lancar dan memuat indikator jurnal serta *deadline* tugas sesuai bulan terpilih.
- Tanggal yang memiliki jurnal dan tanggal dengan *deadline* tugas dapat dibedakan secara visual dengan jelas.
- Mengklik tanggal menampilkan jurnal dan *deadline* pada tanggal tersebut serta tombol pintas buat jurnal dengan tanggal yang sudah terpilih.
- Klik item jurnal pada panel tanggal membuka Pop-up Detail Jurnal dengan data lengkap dan foto yang dapat diperbesar/diunduh; item tugas tetap membuka form edit tugas.
- Event Google Calendar dari tugas memiliki popup reminder H-1 dan2 jam sebelum tenggat.
- Tampilan kalender dan panel detail tetap rapi dan mudah diakses di layar HP maupun laptop.
- Tanggal merah custom yang ditandai dari panel detail tampil merah di grid, tidak lagi dihitung "hari kerja kosong", dan pengingat jurnal harian tidak dikirim pada tanggal tersebut.

---

## 6. Log Perubahan
- **v1.0:** Spesifikasi awal Kalender Interaktif (navigasi bulan, indikator tanggal terisi jurnal & *deadline* tugas, panel detail tanggal, dan pintas buat jurnal per tanggal) untuk **Carin**.
- **v1.1:** Implementasi penuh backend REST API (`/api/v1/calendar`), agregasi jurnal dan deadline bulanan WIB, validasi format `YYYY-MM`, serta frontend React PWA (`CalendarPage`, `CalendarHeader`, `CalendarGrid`, `CalendarDetailPanel`) dengan integrasi navigasi hash dan prefill tanggal ke `JournalFormPage`.
- **v1.2:** Penambahan jam deadline opsional (`deadline_time` format `HH:MM` WIB) pada tugas, integrasi Google Calendar (OAuth 2.0, sinkronisasi event tugas ke Google Calendar), serta penambahan indikator status integrasi dan tombol sinkronisasi manual di header kalender.
- **v1.3:** Tugas di panel detail kalender bisa diklik untuk diedit (membuka form edit tugas), tanggal yang sudah lewat dinonaktifkan (disabled) di grid kalender dan input tanggal, perbaikan zona waktu Asia/Jakarta pada sinkronisasi Google Calendar, serta penanganan error sinkronisasi yang lebih informatif.
- **v1.4:** Penambahan animasi *stagger* GSAP pada sel kalender saat bulan berubah dan pada item panel detail saat tanggal dipilih. Logika pemilihan tanggal, WIB, dan data kalender tidak berubah.
- **v1.5:** Transisi CSS pada item panel detail dipersempit ke `transition-colors` agar tidak bertabrakan dengan GSAP. Modal Google Calendar mengunci scroll halaman dan mengembalikan fokus saat ditutup.
- **v1.6:** Tanggal lampau (WIB) kembali dapat diklik/dipilih di grid Kalender untuk melihat dan membuka/mengedit jurnal serta *deadline* tugas pada tanggal tersebut. Aturan pembatasan tanggal lampau dipisahkan: hanya berlaku untuk penjadwalan/*deadline* tugas baru, bukan untuk navigasi riwayat.
- **v1.7:** Integrasi Google Calendar aktif otomatis setelah login Google (satu alur OAuth). Status koneksi dan aksi sinkronisasi dipusatkan di halaman Profil; data kalender dibatasi per `user_id` dan endpoint dilindungi `auth:sanctum`.
- **v1.8:** Klik item jurnal pada panel tanggal kini membuka Pop-up Detail Jurnal (data lengkap, foto lightbox/unduh, tombol Edit). Payload `GET /api/v1/calendar` menyertakan `attachments` jurnal agar detail dari Kalender lengkap. Item tugas tetap membuka form edit; WIB dan pagination default `10` tidak berubah.
- **v1.9:** Event Google Calendar yang disinkronkan dari tugas kini memiliki `reminders.overrides` popup 1440 menit (H-1) dan120 menit (2 jam) sebelum tenggat; event lama ikut diperbarui saat **Sinkronkan Semua Tugas**. Tampilan kalender dan aturan WIB tidak berubah.
- **v1.10:** Penanda tanggal merah pada grid Kalender: Sabtu, Minggu, libur nasional, dan cuti bersama Indonesia 2026–2027 (data hardcoded di `frontend/src/utils/holidays.js`, sumber SKB 3 Menteri) tampil sel merah `#FFDAD6` dengan angka `#93000A`, tooltip nama libur, dan legenda "Tanggal merah". Murni frontend; API, backend, WIB, dan pagination tidak berubah.
- **v1.11:** Tanggal merah custom via tombol di panel detail (`POST /api/v1/calendar/red-dates/toggle`, tabel `custom_holidays` per user, field `is_custom_holiday` pada payload kalender). Tanggal yang ditandai jadi merah di grid, indikator "hari kerja kosong" hilang, dan pengingat jurnal harian (`notifications:journal`) dilewati pada tanggal tersebut. Pagination default `10` dan WIB tidak berubah.