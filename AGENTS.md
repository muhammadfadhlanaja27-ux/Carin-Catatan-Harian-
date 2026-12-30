# AGENTS.md — Carin (Pencatatan Harian)

## 1. Gambaran Proyek
**Carin** (singkatan dari **Pencatatan Harian**) adalah aplikasi **Progressive Web App (PWA)** pribadi untuk mencatat jurnal kegiatan harian PKL, memantau tugas ber-*deadline*, melihat rekapan harian–mingguan–bulanan beserta *export* Excel, dan memantau jadwal melalui kalender interaktif.

- **Penggunaan:** Pribadi dengan **Login Google** sebagai pintu masuk utama. Seluruh data (jurnal, tugas, tag, dan token Google Calendar) terikat pada akun pengguna (`user_id`) yang sedang login.
- **Batasan Fitur (Scope Freeze):** Fokus pada 5 fitur utama:
  1. Dashboard Rekapan (Harian – Mingguan – Bulanan) & Prioritas Tugas
  2. Form Pencatatan Harian & Riwayat Jurnal
  3. Kalender Interaktif (termasuk integrasi Google Calendar)
  4. Manajemen Tugas & Deadline (termasuk jam deadline opsional `HH:MM` WIB)
  5. CRUD Manajemen Tag
  - **Modul pendukung:** Autentikasi Google (login + otorisasi Google Calendar dalam satu alur OAuth 2.0), halaman Profil (info akun, status koneksi Calendar, logout), serta **Notifikasi & Pengingat** (Web Push PWA, pengingat jurnal harian, pengingat deadline tugas, dan Google Calendar reminder). Modul ini bukan fitur bisnis baru dan tidak boleh berkembang di luar kebutuhan autentikasi/profil/notifikasi-pengingat.
  - **Dilarang menambahkan fitur di luar 5 modul inti + modul pendukung**, termasuk fitur generator draf laporan PKL otomatis.
- **Perangkat Target:** Responsif untuk layar **HP (mobile-first)** dan **laptop/desktop**, serta dapat di-*install* sebagai PWA.

---

## 2. Tech Stack & Arsitektur
- **Frontend PWA:** React (JavaScript atau TypeScript), Vite, Tailwind CSS, dan `vite-plugin-pwa` (*manifest* + *service worker*).
- **Animasi UI:** `motion` (`motion/react`) untuk transisi *stateful* (modal, *popover*, *toast*, *accordion*, *lightbox*), `gsap` (`gsap.context`) untuk *stagger/entrance* daftar yang di-*code-split*, dan komponen **Lens** lokal berbasis Motion untuk efek kaca pembesar pada pratinjau gambar bukti dokumentasi (desktop saja).
- **Backend & Database:** Laravel REST API dengan database **`db_carin`** (database relasional) dan *storage* untuk file bukti dokumentasi.
- **Autentikasi:** **Google OAuth 2.0** sebagai satu-satunya pintu masuk, memakai **Laravel Sanctum (SPA session)**. Satu alur OAuth meminta scope profil + `calendar.events`, sehingga login sekaligus mengaktifkan Google Calendar tanpa tombol hubungkan terpisah. Seluruh endpoint `/api/v1` dilindungi middleware `auth:sanctum` kecuali endpoint publik `auth/google/redirect` dan `auth/google/callback`.
- **Notifikasi & Pengingat:** Web Push Notification PWA memakai **VAPID** + `minishlink/web-push` (backend) dan Service Worker `injectManifest` (frontend). Pengingat dijalankan oleh command Laravel yang dijadwalkan **setiap menit** (`schedule:run` cron) dengan perhitungan `Asia/Jakarta`; event Google Calendar memakai `reminders.overrides` popup 1440 &120 menit.
- **Export Spreadsheet:** Mendukung *export* rekap mingguan dan bulanan ke format Excel (`.xlsx` / `.csv`).
- **Zona Waktu Acuan:** Seluruh perhitungan *"Hari Ini"*, indikator kalender, batas *deadline* tugas, dan rekap periode wajib menggunakan zona waktu **`Asia/Jakarta` (WIB)**.

---

## 3. Design System & Referensi Visual
Mengadaptasi gaya antarmuka bersih, hangat, dan terstruktur dari referensi desain di folder `docs/design/`:
- **Sumber Referensi UI/UX:**
  - `docs/design/DESIGN.md` sebagai acuan *design tokens*, permukaan, dan gaya visual.
  - `docs/design/dashboard-rekap.html`, `docs/design/jurnal-harian.html`, `docs/design/kalender.html`, dan `docs/design/manajemen-tugas.html` sebagai acuan tata letak dan komponen saat menerjemahkan ke React + Tailwind CSS (bukan disalin mentah tanpa penyesuaian *state*, validasi, dan API `db_carin`).
- **Prioritas Sumber Kebenaran (Source of Truth):** Jika ada perbedaan antara aset di `docs/design/` dengan spesifikasi, acuan utama tetap berada pada `AGENTS.md`, `SCHEMA_API.md`, dan `docs/features/*.md` (termasuk batasan 4 fitur inti dan zona waktu `Asia/Jakarta`).
- **Palet Warna:**
  - Latar belakang utama (*canvas*): Warm cream / off-white (`#F7F6F2`).
  - Permukaan kartu (*card*): Putih bersih (`#FFFFFF`) dan aksen lembut kehijauan/sage (`#EEF2EB`) untuk sorotan tertentu.
  - Garis batas (*border*): Halus netral (`#E6E4DD`).
  - Aksen utama / tombol aksi aktif / *floating action button* (`+`): Gelap charcoal/forest (`#1A2421` atau `#222624`).
  - Indikator urgensi *deadline*: Mengikuti token urgensi (`urgent`, `soon`, `scheduled`) pada `DESIGN.md` dan aturan prioritas deadline di Bagian 4.
- **Tata Letak & Navigasi:** *Bottom navigation bar* di tampilan HP, tata letak responsif yang lega di laptop, serta tombol *floating action button* (`+`) dengan menu pilihan aksi cepat (**"Tambah Jurnal"** dan **"Tambah Tugas"**). Navigasi memiliki 4 item: **Dashboard**, **Kalender**, **Jurnal & Tugas**, dan **Profil**. Indikator aktif bergeser mulus mengikuti item aktif (Motion), dengan pengukuran posisi dinamis dan fallback tanpa animasi saat `prefers-reduced-motion`.
- **Bahasa Antarmuka:** Gunakan bahasa Indonesia yang natural dan konsisten pada label UI, status, pesan validasi, dan dokumentasi.

### Aturan Animasi & Micro-interaction
- **Pembagian Peran (wajib):**
  - **Motion** memiliki animasi yang dikendalikan *state* React: modal/backdrop, *toast*, menu FAB, *accordion*, tab, dan *lightbox*. Gunakan `m` + `LazyMotion` (`domAnimation`) dan `MotionConfig reducedMotion="user"`.
  - **GSAP** hanya untuk *entrance/stagger* daftar setelah data siap. Wajib memakai `gsap.context()` dan `revert()` saat *cleanup*, batas maksimal 10 item, dan *dynamic import* agar tidak masuk *bundle* awal.
  - **Lens** hanya untuk pratinjau gambar bukti dokumentasi dan hanya aktif pada perangkat dengan pointer halus (`hover: hover` + `pointer: fine`). Di perangkat sentuh, gunakan *lightbox* biasa.
- **Larangan Konflik:** Satu elemen hanya boleh dianimasikan oleh satu engine pada satu waktu. Jika butuh keduanya, gunakan *wrapper* bersarang (GSAP di luar, Motion di dalam) dan jangan menulis properti `transform`/`opacity` yang sama dari dua engine. Elemen yang dianimasikan GSAP tidak boleh memakai `transition-all`; gunakan transisi spesifik (e.g., `transition-colors`) untuk mencegah konflik antara CSS transition dan GSAP animation.
- **Token Durasi:** Ikuti `docs/design/DESIGN.md` (`state-change` 120ms, `surface-enter` 220ms, `surface-exit` 150ms, easing `cubic-bezier(0.2, 0, 0, 1)` untuk masuk dan `cubic-bezier(0.3, 0, 1, 1)` untuk keluar).
- **Aksesibilitas & Performa:** Hormati `prefers-reduced-motion` di Motion, GSAP, Lens, dan CSS global. Animasikan `opacity`/`transform` (dan `height` *auto* khusus *accordion*), hindari animasi layout yang memicu reflow, dan jaga agar animasi tetap ringan di HP maupun desktop. Modal harus mengunci scroll halaman (`overflow: hidden`) dan mengembalikan fokus ke elemen pemicu saat ditutup.
- **Batasan Data:** Animasi tidak boleh mengubah alur modal, logika data, zona waktu `Asia/Jakarta`, pagination (`per_page` default `10`, reset `page = 1`), maupun ruang lingkup 5 fitur inti.

---

## 4. Aturan Logika Inti
1. **Prioritas Otomatis Deadline Tugas (`status != 'done'`):**
  - Hitung selisih hari `diff_days = deadline_date - today_wib`:
    - **Mendesak (`urgent`):** `deadline_date` tidak null dan `diff_days <= 2` (termasuk hari ini `0` dan lewat tenggat `< 0`).
    - **Segera (`soon`):** `deadline_date` tidak null dan `3 <= diff_days <= 7`.
    - **Terjadwal (`scheduled`):** `deadline_date` null atau `diff_days > 7`.
  - Urutan tampil: `urgent` -> `soon` -> `scheduled`, lalu `deadline_date ASC` (null di akhir), lalu `priority` (`high` -> `medium` -> `low`).
2. **Rentang Waktu Rekap (WIB):**
  - **Hari Ini (`daily`):** `activity_date = today_wib`.
  - **Minggu Ini (`weekly`):** Senin s.d. Minggu pada pekan tanggal acuan.
  - **Bulan Ini (`monthly`):** Tanggal `1` s.d. akhir bulan pada bulan tanggal acuan.
3. **Form Pencatatan Harian:**
  - Bagian wajib tampil langsung di depan: tanggal kegiatan (default hari ini WIB), judul kegiatan, rincian pekerjaan, dan pilihan tautan tugas aktif.
  - Bagian opsional *collapsible* / *accordion* (tertutup secara *default*): kendala & solusi, bukti dokumentasi (unggah gambar + *caption* opsional), dan tag/kategori.
4. **Update Jurnal dengan Lampiran (`multipart/form-data`):**
   - Pada endpoint `POST /api/v1/journals/{id}`, sertakan `_method=PUT` saat mengirim payload `multipart/form-data`.
5. **Filter Bulan Dashboard (WIB):**
   - Dashboard menyediakan tab **Daftar Tugas** dan **Daftar Jurnal** dengan filter bulan `YYYY-MM` berbasis `Asia/Jakarta`.
   - **Daftar Jurnal** memakai rentang `from` (tanggal 1) dan `to` (akhir bulan) pada endpoint jurnal.
   - **Daftar Tugas** memakai parameter `month` pada endpoint tugas; tugas dengan `deadline_date = NULL` tetap ditampilkan.
   - Setiap perubahan tab, bulan, atau `per_page` wajib mereset `page = 1`, dan pagination mengikuti standar `per_page` default `10`.
6. **Autentikasi & Isolasi Data per User:**
   - Login Google adalah satu-satunya cara masuk. Tidak ada halaman publik selain layar login dan endpoint OAuth.
   - Seluruh query `tasks`, `journals`, `tags`, dan `google_tokens` wajib dibatasi `user_id` milik pengguna aktif; resource milik user lain diperlakukan sebagai `404`.
   - Validasi relasi (mis. `task_id`, `tags[]`, lampiran) harus memastikan relasi tersebut milik user yang sama.
   - Data lama tanpa `user_id` diklaim otomatis oleh akun Google pertama yang berhasil login (dalam satu transaksi).
   - Logout mengakhiri session tanpa menghapus token Google Calendar; pemutusan integrasi Calendar dilakukan terpisah dari halaman Profil.

---

## 5. Integrasi Skill OpenCode (`superpowers` & `ponytail`)
- Gunakan *skill* dari **`superpowers`** untuk merencanakan, menyusun langkah implementasi per fitur, menguji, dan menjaga eksekusi tetap terstruktur.
- Gunakan *skill* dari **`ponytail`** untuk meninjau kualitas kode, memeriksa *technical debt*, dan merapikan struktur setelah fitur selesai atau saat kode mulai menumpuk.
- Seluruh *skill* wajib mengikuti aturan di `AGENTS.md`, `SCHEMA_API.md`, dan `docs/features/*.md`—tidak boleh menambah fitur di luar kesepakatan.

---

## 6. Aturan Modifikasi & Sinkronisasi Dokumen `.md`
1. **Baca Konteks Dulu:** Selalu baca `AGENTS.md`, `SCHEMA_API.md`, `docs/design/DESIGN.md` (bila menyentuh UI), dan file fitur terkait di `docs/features/` sebelum menulis atau mengubah kode.
2. **Kerjakan Per Fitur:** Fokus pada satu fitur sesuai spesifikasi aktif tanpa merombak bagian lain yang tidak diminta.
3. **Wajib Update `.md` Saat Ada Perubahan:** Setiap kali ada perubahan fitur, alur, kolom, atau *endpoint*:
  - Perbarui file fitur terkait di `docs/features/<nama-fitur>.md`.
  - Perbarui `SCHEMA_API.md` jika struktur tabel `db_carin` atau *endpoint* berubah.
  - Perbarui `AGENTS.md` jika aturan global, *tech stack*, *design system*, atau ruang lingkup berubah.
  - Catat perubahan singkat pada bagian log perubahan dokumen agar kode dan dokumentasi tetap sejalan.


### Pagination & Pengaturan `per_page` (Default `10`)
- Seluruh endpoint daftar (*list*) pada REST API Laravel (`db_carin`) dan tampilan daftar di frontend React PWA wajib mendukung parameter `page` dan `per_page`.
- Nilai bawaan (`default`) `per_page` adalah **`10`** (dan `page` bawaan adalah **`1`**).
- Ukuran halaman (`per_page`) dapat diatur oleh pengguna dan divalidasi di backend (misalnya bilangan bulat minimal `1` dan maksimal `100`; nilai tidak valid ditolak dengan respons validasi yang jelas).
- Mengubah nilai `per_page` atau mengubah filter/periode/pencarian harus mereset posisi halaman ke `page = 1`.
- Respons pagination menyertakan metadata halaman (`current_page`, `per_page`, `total`, `last_page` / `from`–`to`) agar navigasi halaman dan informasi jumlah data konsisten di tampilan HP (*mobile-first*) maupun *desktop*.

### Google OAuth Callback Redirect URL
- Endpoint publik `GET /api/v1/auth/google/redirect` membuat URL otorisasi Google dengan scope `openid`, `email`, `profile`, dan `https://www.googleapis.com/auth/calendar.events`. Parameter `state` disimpan single-use di cache selama 10 menit (`google_oauth_state:{state}`), bukan di session, dan route tetap memakai middleware `web` agar session login siap setelah callback; frontend hanya boleh bernavigasi ke URL `https` dengan host `accounts.google.com`.
- Endpoint publik `GET /api/v1/auth/google/callback` menukar authorization code, membuat/memperbarui user, menyimpan token Google Calendar, lalu login session.
- Setelah berhasil, callback melakukan redirect ke **`{FRONTEND_URL}/#profil?login=success`**.
- `FRONTEND_URL` dikonfigurasi via `services.google.frontend_url` di `config/services.php` (default: `http://localhost:5173`).
- Bisa diubah via environment variable `FRONTEND_URL` di `.env` untuk mendukung akses via IP LAN atau domain production.
- Saat gagal, redirect ke `{FRONTEND_URL}/#login?error={message}`.
- Endpoint lama `/api/v1/google/auth` dan `/api/v1/google/callback` digantikan oleh endpoint `auth/google/*` di atas.

### Sanctum & Session
- API memakai Sanctum SPA session (`$middleware->statefulApi()`), dengan `SANCTUM_STATEFUL_DOMAINS`, `SESSION_DOMAIN`, `SESSION_SAME_SITE=lax`, dan `SESSION_SECURE_COOKIE` sesuai environment.
- Frontend wajib memakai `credentials: 'include'` dan mengambil `/sanctum/csrf-cookie` sebelum request non-GET.
- Host `FRONTEND_URL` otomatis ditambahkan ke `SANCTUM_STATEFUL_DOMAINS`. Untuk akses IP LAN, set `FRONTEND_URL` ke origin LAN, jalankan backend dengan `--host=0.0.0.0`, dan daftarkan redirect URI LAN di Google Console.
- Logout (`POST /api/v1/auth/logout`) mengakhiri session; token Google Calendar tetap tersimpan. Pemutusan token dilakukan melalui `POST /api/v1/google/disconnect`.

### Deployment Produksi (`carin.hleven.my.id`)
- Frontend dan backend memakai satu origin: `https://carin.hleven.my.id`.
- `backend/.env`: `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://carin.hleven.my.id`, `FRONTEND_URL=https://carin.hleven.my.id`, `SANCTUM_STATEFUL_DOMAINS=carin.hleven.my.id` (host tanpa skema), `SESSION_DOMAIN=carin.hleven.my.id`, `SESSION_SECURE_COOKIE=true`, dan `GOOGLE_REDIRECT_URI=https://carin.hleven.my.id/api/v1/auth/google/callback`.
- `TRUSTED_PROXIES` diisi reverse proxy/load balancer (mis. `127.0.0.1,::1`; `*` hanya bila alamat proxy tidak diketahui) agar `X-Forwarded-Proto` dibaca; `AppServiceProvider` memanggil `URL::forceScheme('https')` saat `APP_ENV=production`.
- `config/cors.php` mengambil origin dari `FRONTEND_URL` dan `supports_credentials=true`; fallback localhost hanya aktif saat `APP_ENV != production`.
- `frontend/.env.production`: `VITE_API_BASE_URL=https://carin.hleven.my.id/api/v1` (dev lokal tetap memakai `.env` relatif `/api/v1` + proxy Vite).
- Google Cloud Console: daftarkan Authorized redirect URI di atas dan authorized domain `hleven.my.id`.
- Setelah mengubah konfigurasi: `php artisan config:clear`, `php artisan route:clear`, lalu `npm run build`.
- Subscription Web Push terikat origin; subscription lama dari localhost tidak berlaku di domain baru dan perlu diaktifkan ulang dari Profil.

### Notifikasi & Scheduler
- VAPID dikonfigurasi via `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, dan `VAPID_SUBJECT` (default `mailto:admin@carin.local`) di `backend/.env` (dibaca `config/services.php` bagian `push`). Setelah mengubah `.env`, jalankan `php artisan config:clear`; public key di-`trim` dan divalidasi Base64URL P-256 (65 byte, prefix `0x04`), dan bila kunci belum lengkap/tidak valid, endpoint publik-kunci/uji Web Push mengembalikan `503` dengan pesan yang jelas.
- Command `notifications:journal` dan `notifications:deadline` dijadwalkan `everyMinute()` di `routes/console.php`; cron wajib menjalankan `php artisan schedule:run` setiap menit.
- Pengiriman push memakai `minishlink/web-push`; endpoint basi (`404`/`410`) dihapus dari `push_subscriptions`.
- Web Push hanya berjalan pada secure context (HTTPS atau `localhost`); akses IP LAN non-HTTPS menampilkan pesan error yang jelas tanpa crash.

---

## 7. Log Perubahan Dokumen
- **2026-12-03:** Penambahan autentikasi Google (login + otorisasi Calendar satu alur), isolasi data per `user_id`, navigasi Profil, halaman Profil, dan pembaruan aturan endpoint/redirect. Pagination default `10` dan zona waktu `Asia/Jakarta` tidak berubah.
- **2026-12-03:** Penambahan Subtask/Checklist nested pada Manajemen Tugas (`subtasks`, endpoint `/api/v1/tasks/{task}/subtasks*`, auto-complete saat semua root subtask selesai, checklist di deskripsi event Google Calendar, progress bar kartu tugas). Masih dalam ruang lingkup fitur Manajemen Tugas; pagination default `10` dan WIB tidak berubah.
- **2026-12-04:** Form tugas berulang (Recurring Tasks) pada modal Tambah/Edit Tugas dan pop-up Detail Tugas saat kartu tugas diklik (Jurnal & Tugas, Dashboard, Kalender) dengan checklist yang bisa dicentang langsung serta tombol Edit. Pagination default `10`, filter bulan, zona waktu `Asia/Jakarta`, dan sinkronisasi Google Calendar tidak berubah.
- **2026-12-04:** Activity Timeline pada pop-up Detail Tugas (tabel `task_activities`, log otomatis `system` + catatan progres manual `manual_note`, endpoint `/api/v1/tasks/{task}/activities*`, tampilan 5 terbaru + "Lihat semua" dengan waktu `HH.MM WIB`). Masih dalam ruang lingkup fitur Manajemen Tugas; pagination default `10` dan WIB tidak berubah.
- **2026-12-04:** Checklist pada mode Tambah Tugas Baru (state lokal, dikirim sebagai `subtasks[]` saat `POST /tasks`) serta kolom `deadline_date`/`deadline_time` (WIB) pada setiap subtask dengan input Tanggal & Jam Selesai opsional; target selesai tampil di Detail Tugas dan ikut di deskripsi event Google Calendar. Pagination default `10` dan WIB tidak berubah.
- **2026-12-04:** Foto Terkait pada pop-up Detail Tugas (thumbnail, lightbox Lens, tombol unduh) dari lampiran jurnal yang tertaut ke tugas, plus endpoint terautentikasi `GET /api/v1/task-attachments/{id}/file?download=0|1` dengan nama file bersih. Tanpa tabel baru; isolasi `user_id`, pagination default `10`, dan WIB tidak berubah.
- **2026-12-04:** Pop-up Detail Jurnal dari Dashboard, Riwayat Jurnal, dan panel tanggal Kalender (data lengkap, tag, tugas tertaut, kendala/solusi, galeri foto dengan lightbox/Lens dan unduhan), plus endpoint terautentikasi `GET /api/v1/journal-attachments/{id}/file?download=0|1`. Payload `GET /api/v1/calendar` menyertakan `journals.attachments`. Tanpa tabel baru; isolasi `user_id`, pagination default `10`, WIB, dan alur edit/hapus tidak berubah.
- **2026-12-04:** Export Excel dirombak menjadi workbook 3 worksheet (Ringkasan, Jurnal, Tugas) memakai PhpSpreadsheet: metadata periode/WIB, KPI rumus dinamis, grafik, data jurnal dengan jumlah foto, data tugas dengan progres/perulangan/Google Calendar, palet hangat DESIGN, freeze panes, auto-filter, conditional formatting, dan page setup A4 Landscape. Hanya data `user_id` yang login; tanpa tabel baru, pagination default `10` dan WIB tidak berubah.
- **2026-12-04:** Penambahan modul pendukung Notifikasi & Pengingat: Web Push PWA (VAPID, `push_subscriptions`, `notification_preferences`), scheduler WIB tiap menit untuk pengingat jurnal Senin–Jumat 17:00 dan deadline H-1/2 jam, serta Google Calendar `reminders.overrides` popup 1440/120 menit. Scope Freeze diperbarui; isolasi `user_id`, pagination default `10`, dan WIB tidak berubah.
- **2026-12-07:** Perbaikan 503 Web Push: kunci VAPID di-*generate* dan diisi ke `backend/.env`, default `VAPID_SUBJECT=mailto:admin@carin.local`, panduan `config:clear` + verifikasi endpoint `200` ditambahkan. Tidak ada perubahan fitur, skema tabel, pagination `10`, maupun WIB.
- **2026-12-07:** Perbaikan `Registration failed - push service error`: public key VAPID di-`trim` + divalidasi (Base64URL P-256, 65 byte, prefix `0x04`), helper frontend memvalidasi hasil decode dan mendaftar ulang setelah unsubscribe subscription basi, plus pesan bantuan Brave/HTTP yang ramah. Tidak ada perubahan skema, pagination `10`, maupun WIB.
- **2026-12-07:** Transisi konfigurasi ke produksi `https://carin.hleven.my.id`: `APP_URL`/`FRONTEND_URL`/Sanctum/CORS/cookie HTTPS, `GOOGLE_REDIRECT_URI` produksi, dan `frontend/.env.production` dengan API absolut. Web Push tetap memakai VAPID yang sama namun subscription lama dari localhost perlu didaftarkan ulang. Skema, pagination `10`, dan WIB tidak berubah.
- **2026-12-07:** Perbaikan redirect OAuth: route `/auth/google/redirect` memakai middleware `web` (session `state` tetap dibuat tanpa `Origin`/`Referer`), dan frontend memvalidasi URL otorisasi hanya ke `accounts.google.com` sebelum navigasi.
- **2026-12-07:** Perbaikan konsistensi session OAuth produksi: `TRUSTED_PROXIES` + `URL::forceScheme('https')` saat production, cookie `Secure`/`SameSite=lax` pada domain `carin.hleven.my.id`, dan test round-trip cookie `state` OAuth.
- **2026-12-07:** Perbaikan `State OAuth tidak valid`: parameter `state` dipindah dari session ke cache single-use 10 menit (`Cache::put/pull`), tetap tervalidasi terhadap CSRF, dan session login tetap dibuat lewat middleware `web` saat callback.
- **2026-12-30:** Penanda tanggal merah di grid Kalender: Sabtu, Minggu, libur nasional, dan cuti bersama Indonesia 2026–2027 (SKB 3 Menteri, hardcoded di `frontend/src/utils/holidays.js`) tampil sel merah dengan nama libur di tooltip, plus legenda baru. Tanpa perubahan backend, API, skema, pagination `10`, maupun WIB.
- **2026-12-30:** Tanggal merah custom (mis. libur kantor) dari panel detail Kalender: tabel `custom_holidays` per `user_id`, endpoint `POST /api/v1/calendar/red-dates/toggle`, field `is_custom_holiday` pada payload `GET /api/v1/calendar`, dan pengingat jurnal harian dilewati pada tanggal tersebut. Tanpa perubahan Google Calendar, pagination `10`, maupun WIB.
- **2026-12-30:** Login email+password pelengkap Google: `POST /api/v1/auth/login` (publik, rate-limit 5 gagal/menit, pesan generik), `POST /api/v1/auth/password` (hash bcrypt, `current_password` bila sudah diset, throttle 6/menit), field `password_set` pada `GET /api/v1/auth/me`, form login di LoginPage, kartu Password di Profil. Identitas menyatu di tabel `users`, tanpa registrasi publik; pagination `10` dan WIB tidak berubah.
- **2026-12-30:** Register publik: `POST /api/v1/auth/register` (buat akun + auto-login, rate-limit 5 request/menit per IP, email duplikat `422`) + form Daftar di LoginPage (toggle Masuk ↔ Daftar). Tanpa verifikasi email (`email_verified_at` null); merge Google via match `email` tidak berubah; skema tabel, pagination `10`, dan WIB tidak berubah.

---
