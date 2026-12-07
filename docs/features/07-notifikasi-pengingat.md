# 07-notifikasi-pengingat.md — Notifikasi Web Push & Pengingat

Dokumen ini mendefinisikan fitur pendukung **Notifikasi Web Push** dan **Pengingat** pada aplikasi PWA **Carin**. Acuan global, *design system*, zona waktu (`Asia/Jakarta` / WIB), serta skema data merujuk pada `AGENTS.md` dan `SCHEMA_API.md` (`db_carin`).

---

## 1. Tujuan Fitur
Memberi pengingat otomatis kepada pengguna melalui **Web Push Notification PWA** agar tidak melewatkan pengisian jurnal harian dan tenggat tugas, serta menambahkan *reminder* pada event Google Calendar yang disinkronkan.

---

## 2. Ruang Lingkup
1. **Infrastruktur Web Push:** VAPID, tabel `push_subscriptions` & `notification_preferences`, endpoint subscribe/unsubscribe/test, handler `push` & `notificationclick` pada Service Worker.
2. **Pengingat Pengisian Jurnal:** Senin–Jumat pukul **17:00 WIB** (default, dapat diubah di Profil), hanya jika user belum mencatat jurnal pada hari itu (WIB), tidak terkirim ganda di hari yang sama.
3. **Pengingat Deadline Tugas:** Web Push pada **H-1** (24 jam sebelum tenggat) dan **2 jam sebelum tenggat** untuk tugas `status != 'done'`, plus **Google Calendar reminder** (popup 1440 menit & 120 menit) saat task disinkronkan.
4. **UI Pengaturan di Profil:** izin Web Push, jam pengingat jurnal, toggle H-1 &2 jam, tombol uji notifikasi.

---

## 3. Komponen & Tampilan UI (Profil)
Mengikuti `docs/design/DESIGN.md` (canvas `#F7F6F2`, card `#FFFFFF`/`#EEF2EB`, border `#E6E4DD`, aksen `#1A2421`, radius `rounded-xl`, transisi `duration-state-change`):

1. **Kartu Notifikasi & Pengingat** pada `ProfilePage`:
   - Status izin Web Push + tombol **"Aktifkan Notifikasi"** / **"Nonaktifkan"**.
   - Toggle **Pengingat Jurnal Harian** + input jam (default `17:00` WIB).
   - Toggle **Pengingat Deadline H-1** dan **Pengingat Deadline 2 Jam**.
   - Tombol **"Uji Coba Notifikasi"**.
   - Pesan error jelas bila browser tidak mendukung push atau diakses lewat IP LAN non-HTTPS.
2. **Service Worker** menampilkan notifikasi dengan judul, isi, dan membuka/fokus tab aplikasi saat notifikasi diklik.

---

## 4. Aturan Logika (WIB)
1. Seluruh jadwal, marker, dan payload menggunakan zona waktu `Asia/Jakarta`.
2. **Pengingat jurnal dikirim jika semua terpenuhi:**
   - Hari Senin–Jumat.
   - Preferensi `push_enabled` & `journal_reminder_enabled` aktif dan user punya minimal satu subscription.
   - Waktu WIB berada pada jendela `[jam_pengingat, jam_pengingat + 5 menit]`.
   - Belum ada jurnal `activity_date = hari_ini_wib`.
   - `last_journal_reminder_date != hari_ini_wib`.
   - Setelah kirim sukses **atau** jurnal sudah ada → `last_journal_reminder_date = hari_ini_wib`.
3. **Pengingat deadline dikirim jika:**
   - `status != 'done'` dan `deadline_date` terisi.
   - `deadlineAt` = `deadline_date + deadline_time`; tanpa jam → `deadline_date 23:59:59` WIB.
   - Waktu WIB pada jendela ±5 menit terhadap `deadlineAt - 24 jam` (H-1) atau `deadlineAt - 2 jam`.
   - Preferensi terkait aktif dan marker `reminder_h1_sent_at` / `reminder_h2_sent_at` masih `NULL`.
   - Setelah kirim sukses → marker diisi `now_wib`.
   - Endpoint push basi (`404`/`410`) dihapus dari `push_subscriptions`.
4. **Google Calendar:** event memakai `reminders.useDefault = false` dan overrides popup `1440` & `120` menit. `syncAll` juga memperbarui event lama (backfill).
5. Scheduler Laravel dijalankan `schedule:run` setiap menit (cron) dan menghitung waktu di command dengan WIB.

---

## 5. Endpoint API Terkait
> Semua endpoint memerlukan session login Google (`auth:sanctum`) dan hanya mengakses data milik `user_id` yang sedang login.

- `GET /api/v1/push/public-key`
- `POST /api/v1/push/subscribe` (`endpoint`, `keys.p256dh`, `keys.auth`)
- `POST /api/v1/push/unsubscribe` (`endpoint`)
- `POST /api/v1/push/test`
- `GET /api/v1/notification-preferences`
- `PUT /api/v1/notification-preferences` (`push_enabled`, `journal_reminder_enabled`, `journal_reminder_time`, `deadline_h1_enabled`, `deadline_h2_enabled`)

**Catatan:** Endpoint ini bukan endpoint daftar ber-pagination; pagination default `10` pada endpoint lain tidak berubah.

---

## 6. Kriteria Selesai (Acceptance Criteria)
- Pengguna dapat mengaktifkan/menonaktifkan Web Push dari Profil dan menerima notifikasi uji.
- Pengingat jurnal hanya terkirim Senin–Jumat pada jam yang dikonfigurasi, sekali per hari, dan tidak terkirim bila jurnal hari itu sudah ada.
- Pengingat deadline terkirim H-1 dan 2 jam sebelum tenggat, sekali per jenis, hanya untuk tugas belum selesai.
- Event Google Calendar memiliki popup reminder1440 &120 menit; event lama ikut diperbarui saat sync-all.
- Di IP LAN non-HTTPS, aplikasi menampilkan pesan bahwa Web Push membutuhkan HTTPS/localhost tanpa crash.
- Data subscription/preference terisolasi per `user_id`; desain mengikuti palet hangat DESIGN.

---

## 7. Konfigurasi
1. Package Web Push backend: `minishlink/web-push` (sudah ada di `composer.json`).
2. Generate VAPID:
   `php -r "require 'vendor/autoload.php'; print_r(\Minishlink\WebPush\VAPID::createVapidKeys());"`
3. Isi `backend/.env`:
   ```env
   VAPID_PUBLIC_KEY=<publicKey>
   VAPID_PRIVATE_KEY=<privateKey>
   VAPID_SUBJECT=mailto:admin@carin.local
   ```
4. Bersihkan cache konfigurasi: `php artisan config:clear`.
5. Verifikasi `GET /api/v1/push/public-key` mengembalikan `200` dengan `data.publicKey`. Jika `503`, berarti salah satu kunci VAPID masih kosong.
6. Cron: `* * * * * cd /path/to/backend && php artisan schedule:run >> /dev/null 2>&1`.
7. Push hanya berjalan di secure context (HTTPS atau `localhost`); IP LAN non-HTTPS menampilkan pesan edukasi tanpa crash.
8. Troubleshooting:
   - `503` pada `/push/public-key`: kunci belum diisi, masih ada spasi/newline yang tidak valid, atau public key bukan Base64URL P-256 (65 byte, prefix `0x04`).
   - `Registration failed - push service error`: helper frontend otomatis membatalkan subscription basi lalu mencoba daftar ulang sekali. Jika tetap gagal, tampilkan pesan untuk memeriksa koneksi, izin notifikasi, dan pengaturan Brave **"Use Google services for push messaging"**.
   - Akses lewat HTTP non-localhost: toggle dinonaktifkan dan UI menampilkan pesan bahwa Web Push membutuhkan HTTPS atau `localhost`.
- Subscription Web Push terikat origin. Setelah pindah ke `https://carin.hleven.my.id`, subscription lama dari localhost tidak berlaku dan perlu diaktifkan ulang dari halaman Profil.

---

## 8. Log Perubahan
- **v1.0:** Spesifikasi awal Notifikasi Web Push & Pengingat (subscription, preferensi, scheduler jurnal/deadline, Google Calendar reminder, UI Profil) untuk **Carin**.
- **v1.1 (2026-12-07):** Panduan konfigurasi VAPID dilengkapi (package, generate kunci, `.env`, `config:clear`, verifikasi endpoint `200`), default `VAPID_SUBJECT=mailto:admin@carin.local`, dan perbaikan salah ketik H-1/2 jam.
- **v1.2 (2026-12-07):** Validasi public key VAPID (trim + Base64URL P-256 65 byte), retry subscribe setelah unsubscribe subscription basi, dan pesan bantuan `push service error` (Brave/HTTP) di UI Profil.
- **v1.3 (2026-12-07):** Catatan migrasi origin produksi `https://carin.hleven.my.id`; subscription Web Push lama dari localhost harus didaftarkan ulang.
