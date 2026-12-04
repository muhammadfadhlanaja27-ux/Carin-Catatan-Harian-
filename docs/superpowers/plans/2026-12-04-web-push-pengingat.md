# Web Push Notification + Pengingat Jurnal & Deadline — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menambahkan infrastruktur Web Push Notification PWA serta pengingat pengisian jurnal (Senin–Jumat 17:00 WIB) dan pengingat deadline tugas (H-1 & 2 jam, Web Push + Google Calendar reminder).

**Architecture:** Backend Laravel menyimpan subscription & preferensi per `user_id`, menjalankan command scheduler tiap menit (WIB), dan mengirim push via `minishlink/web-push` + VAPID. Frontend React PWA beralih ke `injectManifest` agar `src/sw.js` bisa menangani event `push` dan `notificationclick`; UI pengaturan ada di halaman Profil. Google Calendar event mendapat `reminders.overrides` popup 1440/120 menit.

**Tech Stack:** Laravel 13 + Sanctum, `minishlink/web-push`, React 19 + Vite + `vite-plugin-pwa` (injectManifest) + `workbox-precaching`, Tailwind + Motion.

**Spec:** `AGENTS.md`, `SCHEMA_API.md`, `docs/design/DESIGN.md`, `docs/features/03-kalender.md`, `docs/features/04-manajemen-tugas.md`, `docs/features/06-autentikasi-profil.md`, `docs/features/07-notifikasi-pengingat.md` (baru).

## Global Constraints
- Zona waktu wajib `Asia/Jakarta` (WIB) untuk semua jadwal, marker, dan payload.
- Seluruh query subscription/preference/notification dibatasi `user_id` yang login; resource user lain → `404`.
- Pagination default `10` tidak berubah (endpoint baru ini bukan endpoint daftar ber-pagination).
- Desain mengikuti `docs/design/DESIGN.md`: canvas `#F7F6F2`, card `#FFFFFF`/`#EEF2EB`, border `#E6E4DD`, aksen `#1A2421`, radius `rounded-xl`, transisi `duration-state-change` 120 ms, label Bahasa Indonesia.
- Target deployment: localhost/HTTPS; akses IP LAN non-HTTPS harus gagal dengan pesan jelas (bukan crash).
- Tugas tanpa `deadline_time` dianggap tenggat `23:59` WIB (H-1 = hari sebelumnya 23:59,2 jam = 21:59).
- Scope Freeze AGENTS.md diperbarui: modul pendukung baru **Notifikasi & Pengingat**.
- Tidak ada commit kecuali diminta.

## Review Focus
1. Subscribe/push hanya di secure context (HTTPS/localhost); di LAN HTTP harus menampilkan error jelas.
2. Scheduler jalan tiap menit — tidak boleh kirim dobel pada hari/jam yang sama (marker + jendela5 menit).
3. Command wajib memakai `Carbon::now('Asia/Jakarta')`, bukan timezone server.
4. Endpoint push basi (`404`/`410`) harus menghapus subscription.
5. Event Google yang sudah tersinkron sebelum deploy harus ikut mendapat reminders (backfill via `syncAll`).

---

### Task 1: Dokumen fitur & sinkronisasi scope

**Files:**
- Create: `docs/features/07-notifikasi-pengingat.md`
- Modify: `AGENTS.md`, `SCHEMA_API.md`, `docs/features/03-kalender.md`, `docs/features/04-manajemen-tugas.md`, `docs/features/06-autentikasi-profil.md`

- [ ] Tulis `07-notifikasi-pengingat.md` (tujuan, tabel, endpoint, logika scheduler, UI, kriteria selesai).
- [ ] Update `AGENTS.md`: tambah modul pendukung Notifikasi & Pengingat, tech stack Web Push, aturan cron, VAPID env, log.
- [ ] Update `SCHEMA_API.md`: tabel `push_subscriptions`, `notification_preferences`, kolom marker `tasks`, endpoint push/preference, Google reminders, log `v1.13`.
- [ ] Update `03-kalender.md`, `04-manajemen-tugas.md`, `06-autentikasi-profil.md` + log perubahan.
- [ ] Verifikasi `git diff --check`.

### Task 2: Migrasi, model, konfigurasi VAPID

**Files:**
- Create: `backend/database/migrations/2026_12_04_000010_create_push_subscriptions_table.php`
- Create: `backend/database/migrations/2026_12_04_000011_create_notification_preferences_table.php`
- Create: `backend/database/migrations/2026_12_04_000012_add_reminder_markers_to_tasks_table.php`
- Create: `backend/app/Models/PushSubscription.php`
- Create: `backend/app/Models/NotificationPreference.php`
- Modify: `backend/app/Models/Task.php`, `backend/app/Models/User.php`
- Modify: `backend/config/services.php`, `backend/.env.example`

**Interfaces:**
- `PushSubscription`: `user_id`, `endpoint` (unique), `p256dh`, `auth`; relasi `user()`.
- `NotificationPreference`: satu baris per `user_id` dengan `push_enabled`, `journal_reminder_enabled`, `journal_reminder_time` (`17:00`), `deadline_h1_enabled`, `deadline_h2_enabled`, `last_journal_reminder_date`.
- `Task` fillable/casts: `reminder_h1_sent_at`, `reminder_h2_sent_at`.
- `config('services.push')` → `vapid_public_key`, `vapid_private_key`, `vapid_subject`.

- [ ] Tulis migrasi + model + config.
- [ ] Jalankan `php artisan migrate` dan test model relasi dasar.
- [ ] Verifikasi `vendor/bin/pint` + `php artisan test --filter=UserTest|TaskManagerTest` (regresi).

### Task 3: WebPushService + endpoint push

**Files:**
- Create: `backend/app/Services/WebPushService.php`
- Create: `backend/app/Http/Controllers/Api/PushController.php`
- Create: `backend/tests/Feature/PushTest.php`
- Modify: `backend/routes/api.php`, `backend/composer.json` (tambah `minishlink/web-push`)

**Interfaces:**
- `GET /api/v1/push/public-key` → `{data:{publicKey}}`
- `POST /api/v1/push/subscribe` body `{endpoint, keys:{p256dh,auth}}` → upsert subscription user login.
- `POST /api/v1/push/unsubscribe` body `{endpoint}` → hapus (idempoten).
- `POST /api/v1/push/test` → kirim payload `{title:"Uji Notifikasi Carin", body:"...", url:"/#profil"}` ke semua subscription user; `422` bila tidak ada subscription.
- `WebPushService::send(User $user, array $payload): int` — kirim ke semua subscription, hapus endpoint `404`/`410`.

- [ ] Tulis test gagal: public-key, subscribe upsert, unsubscribe, test kirim, endpoint user lain `404`.
- [ ] Jalankan test, pastikan gagal.
- [ ] `composer require minishlink/web-push`; implement service + controller + route.
- [ ] Jalankan test, pastikan lulus.

### Task 4: Endpoint preferensi notifikasi

**Files:**
- Create: `backend/app/Http/Controllers/Api/NotificationPreferenceController.php`
- Create: `backend/tests/Feature/NotificationPreferenceTest.php`
- Modify: `backend/routes/api.php`

**Interfaces:**
- `GET /api/v1/notification-preferences` → preferensi user (auto-create default bila belum ada).
- `PUT /api/v1/notification-preferences` body boolean + `journal_reminder_time` (`H:i`) → update.
- Default: `push_enabled/journal_reminder_enabled/deadline_h1_enabled/deadline_h2_enabled = true`, `journal_reminder_time =17:00`.

- [ ] Tulis test gagal: GET default, PUT update, validasi jam salah `422`, user lain tidak terlihat.
- [ ] Implement controller + route; test lulus.

### Task 5: Command pengingat jurnal + scheduler

**Files:**
- Create: `backend/app/Console/Commands/SendJournalReminder.php`
- Create: `backend/tests/Feature/SendJournalReminderTest.php`
- Modify: `backend/routes/console.php`

**Interfaces:**
- Signature: `notifications:journal`.
- Logika WIB: hari Sen–Jumat; preferensi aktif; `now` dalam `[jam, jam+5menit]`; belum ada jurnal hari ini; `last_journal_reminder_date != hari_ini` → kirim push, set marker.
- Jurnal sudah ada hari ini → set marker tanpa kirim.
- Tanpa subscription → lewati tanpa marker (retry menit berikutnya).
- `Schedule::command('notifications:journal')->everyMinute()` di `routes/console.php`.

- [ ] Tulis test gagal: kirim Sen–Jumat, skip akhir pekan, skip bila jurnal ada, tidak duplikat, skip tanpa subscription.
- [ ] Implement command + schedule; test lulus.

### Task 6: Command pengingat deadline + marker task

**Files:**
- Create: `backend/app/Console/Commands/SendDeadlineReminder.php`
- Create: `backend/tests/Feature/SendDeadlineReminderTest.php`
- Modify: `backend/app/Http/Controllers/Api/TaskController.php`, `backend/routes/console.php`

**Interfaces:**
- Signature: `notifications:deadline`.
- `deadlineAt` WIB = `deadline_date + deadline_time`, atau `deadline_date 23:59:59` bila tanpa jam.
- Jendela kirim ±5 menit terhadap `deadlineAt-24jam` (H-1) dan `deadlineAt-2jam`.
- Hanya `status != 'done'`; preferensi `deadline_h1_enabled`/`deadline_h2_enabled`; marker `reminder_h*_sent_at IS NULL`.
- Set marker = `now_wib` setelah kirim sukses.
- `TaskController::update`: reset kedua marker saat `deadline_date`/`deadline_time` berubah.
- `Schedule::command('notifications:deadline')->everyMinute()`.

- [ ] Tulis test gagal: H-1 &2 jam kirim sekali, skip `done`, skip weekend? (deadline bebas hari), reset marker saat deadline berubah.
- [ ] Implement command + reset marker + schedule; test lulus.

### Task 7: Google Calendar reminders + backfill

**Files:**
- Modify: `backend/app/Services/GoogleCalendarService.php`
- Create: `backend/tests/Feature/GoogleCalendarReminderTest.php`

**Interfaces:**
- `buildEvent()` menambahkan:
```php
$event->setReminders([
    'useDefault' => false,
    'overrides' => [
        ['method' => 'popup', 'minutes' => 1440],
        ['method' => 'popup', 'minutes' => 120],
    ],
]);
```
- `syncAll()` juga memperbarui task yang sudah punya `google_event_id` agar event lama ikut mendapat overrides.

- [ ] Tulis test gagal: `buildEvent` menghasilkan overrides `[1440,120]`; `syncAll` memanggil update untuk event lama.
- [ ] Implement; test lulus.

### Task 8: Service Worker push handler (frontend)

**Files:**
- Create: `frontend/src/sw.js`
- Modify: `frontend/vite.config.js`, `frontend/package.json`

**Interfaces:**
- `vite-plugin-pwa` → `strategies: 'injectManifest'`, `srcDir: 'src'`, `filename: 'sw.js'`.
- `src/sw.js`: precache `self.__WB_MANIFEST`, `push` → `showNotification(title,{body,data:{url,tag}})`, `notificationclick` → focus client aktif atau `clients.openWindow(url)`.
- Tambah dependency `workbox-precaching`.

- [ ] Implement SW + konfigurasi Vite.
- [ ] Verifikasi `npm run lint && npm run build`; pastikan `dist/sw.js` berisi handler `push` dan `notificationclick`.

### Task 9: Push helper + UI pengaturan Profil

**Files:**
- Create: `frontend/src/services/push.js`
- Create: `frontend/src/features/profile/components/NotificationSection.jsx`
- Modify: `frontend/src/services/api.js`, `frontend/src/features/profile/ProfilePage.jsx`

**Interfaces:**
- `push.js`: `getVapidPublicKey()`, `subscribeToPush()`, `unsubscribeFromPush()`, `testPushNotification()`; helper `urlBase64ToUint8Array`.
- Cek `Notification` & `PushManager` tersedia; jika tidak / permission `denied` / secure context gagal → pesan Indonesia jelas (termasuk peringatan IP LAN non-HTTPS).
- `NotificationSection` props: `{ showToast }`; memuat preferensi via API, toggle + input time + tombol uji.
- `api.js`: `fetchPushPublicKey`, `subscribePush`, `unsubscribePush`, `testPush`, `fetchNotificationPreferences`, `updateNotificationPreferences`.

- [ ] Implement helper + section + wiring ProfilePage.
- [ ] Verifikasi `npm run lint && npm run build`.

### Task 10: Verifikasi akhir & sinkronisasi dokumen

- [ ] `cd backend && php artisan test` (seluruh suite).
- [ ] `cd frontend && npm run lint && npm run build`.
- [ ] `vendor/bin/pint --test` pada file PHP baru/ubah.
- [ ] Perbarui log versi dokumen bila ada penyimpangan dari rencana.

---

## Daftar File Lengkap
- Backend baru: migrations ×3, `PushSubscription.php`, `NotificationPreference.php`, `WebPushService.php`, `PushController.php`, `NotificationPreferenceController.php`, `SendJournalReminder.php`, `SendDeadlineReminder.php`, tests ×4.
- Backend ubah: `Task.php`, `User.php`, `TaskController.php`, `GoogleCalendarService.php`, `routes/api.php`, `routes/console.php`, `config/services.php`, `.env.example`, `composer.json`.
- Frontend baru: `src/sw.js`, `src/services/push.js`, `src/features/profile/components/NotificationSection.jsx`.
- Frontend ubah: `vite.config.js`, `package.json`, `src/services/api.js`, `src/features/profile/ProfilePage.jsx`.
- Docs: `AGENTS.md`, `SCHEMA_API.md`, `docs/features/03-kalender.md`, `04-manajemen-tugas.md`, `06-autentikasi-profil.md`, baru `07-notifikasi-pengingat.md`.

## Verifikasi Akhir
- Backend: `php artisan test` seluruh suite lulus.
- Frontend: `npm run lint && npm run build` lulus; `dist/sw.js` memuat handler push.
- Manual: izin push di localhost/HTTPS, uji notifikasi, scheduler kirim sekali, Google event punya overrides, tampilan Profil sesuai DESIGN.
