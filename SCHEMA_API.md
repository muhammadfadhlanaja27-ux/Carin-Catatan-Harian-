# SCHEMA_API.md — Carin (Pencatatan Harian)

Dokumen ini menjadi acuan struktur database `db_carin` dan kontrak REST API Laravel untuk aplikasi PWA **Carin**.

Seluruh perhitungan tanggal, batas deadline, dan periode rekap menggunakan zona waktu `Asia/Jakarta` (WIB).

---

## 1. Struktur Database (`db_carin`)

### 1.0. Tabel `users` (Akun Google)

Menyimpan akun pengguna yang login melalui Google. Login Google adalah satu-satunya pintu masuk aplikasi.

| Kolom | Tipe Data | Wajib / Opsional | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` (PK) | Wajib | Primary key auto-increment |
| `google_id` | `VARCHAR(255)` | Opsional (`NULL`) | ID unik akun Google (`sub`). Unique. |
| `name` | `VARCHAR(255)` | Wajib | Nama tampilan dari profil Google |
| `email` | `VARCHAR(255)` | Wajib | Email akun Google. Unique. |
| `avatar_url` | `VARCHAR(2048)` | Opsional (`NULL`) | URL foto profil Google |
| `email_verified_at` | `TIMESTAMP` | Opsional (`NULL`) | Diisi saat login Google berhasil |
| `password` | `VARCHAR(255)` | Opsional (`NULL`) | Tidak dipakai untuk login Google |
| `remember_token` | `VARCHAR(100)` | Opsional (`NULL`) | Token remember session |
| `created_at` | `TIMESTAMP` | Wajib | Waktu data dibuat |
| `updated_at` | `TIMESTAMP` | Wajib | Waktu data diperbarui |

> Catatan migrasi: kolom `user_id` pada `tasks`, `journals`, `tags`, dan `google_tokens` dibuat nullable untuk mengakomodasi data lama. Akun Google pertama yang berhasil login mengklaim data lama tersebut dalam satu transaksi; setelah itu seluruh data baru wajib memiliki `user_id`.

### 1.1. Tabel `tasks` (Daftar Tugas & Deadline)

Menyimpan daftar tugas PKL, tanggal deadline, prioritas, dan status pengerjaan.

| Kolom | Tipe Data | Wajib / Opsional | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` (PK) | Wajib | Primary key auto-increment |
| `user_id` | `BIGINT UNSIGNED` (FK) | Wajib | Relasi ke `users.id`. `ON DELETE CASCADE`. |
| `title` | `VARCHAR(200)` | Wajib | Judul tugas |
| `description` | `TEXT` | Opsional (`NULL`) | Catatan atau detail singkat tugas |
| `deadline_date` | `DATE` | Opsional (`NULL`) | Tanggal batas waktu tugas |
| `deadline_time` | `TIME` | Opsional (`NULL`) | Jam deadline opsional (`HH:MM` WIB). Hanya boleh diisi jika `deadline_date` terisi. |
| `priority` | `ENUM('low','medium','high')` | Wajib | Tingkat prioritas tugas. Default: `medium` |
| `status` | `ENUM('todo','in_progress','done')` | Wajib | Status tugas. Default: `todo` |
| `google_event_id` | `VARCHAR(255)` | Opsional (`NULL`) | ID event Google Calendar yang terhubung dengan tugas ini |
| `is_recurring` | `BOOLEAN` | Wajib | Apakah tugas berulang. Default: `false` |
| `recurrence_type` | `ENUM('daily','weekly','monthly','yearly')` | Opsional (`NULL`) | Pola perulangan; wajib jika `is_recurring = true` |
| `recurrence_days` | `JSON` | Opsional (`NULL`) | Hari perulangan mingguan (`0=Min`–`6=Sab`); dipakai saat `recurrence_type = 'weekly'` |
| `recurrence_end_date` | `DATE` | Opsional (`NULL`) | Tanggal berakhir perulangan (WIB); kosong = tanpa batas |
| `recurrence_parent_id` | `BIGINT UNSIGNED` (FK) | Opsional (`NULL`) | Relasi ke `tasks.id` untuk instance perulangan. `ON DELETE CASCADE` |
| `is_recurring_instance` | `BOOLEAN` | Wajib | Menandai instance hasil generate perulangan. Default: `false` |
| `completed_at` | `TIMESTAMP` | Opsional (`NULL`) | Waktu saat tugas diselesaikan (`status = 'done'`) |
| `reminder_h1_sent_at` | `TIMESTAMP` | Opsional (`NULL`) | Penanda pengingat Web Push H-1 sudah dikirim (WIB); di-reset saat deadline berubah |
| `reminder_h2_sent_at` | `TIMESTAMP` | Opsional (`NULL`) | Penanda pengingat Web Push 2 jam sudah dikirim (WIB); di-reset saat deadline berubah |
| `created_at` | `TIMESTAMP` | Wajib | Waktu data dibuat |
| `updated_at` | `TIMESTAMP` | Wajib | Waktu data diperbarui |

### 1.1a. Tabel `subtasks` (Checklist Tugas, bisa nested)

Menyimpan subtask/checklist milik satu tugas. Mendukung struktur nested via `parent_id` (self-referencing).

| Kolom | Tipe Data | Wajib / Opsional | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` (PK) | Wajib | Primary key auto-increment |
| `task_id` | `BIGINT UNSIGNED` (FK) | Wajib | Relasi ke `tasks.id`. `ON DELETE CASCADE`. |
| `parent_id` | `BIGINT UNSIGNED` (FK) | Opsional (`NULL`) | Relasi ke `subtasks.id` untuk nested. `NULL` = root checklist. `ON DELETE CASCADE`. |
| `user_id` | `BIGINT UNSIGNED` (FK) | Wajib | Relasi ke `users.id`. `ON DELETE CASCADE`. |
| `title` | `VARCHAR(200)` | Wajib | Judul subtask/checklist |
| `is_completed` | `BOOLEAN` | Wajib | Status selesai. Default: `false` |
| `order_index` | `INT UNSIGNED` | Wajib | Urutan tampil dalam level yang sama. Default: `0` |
| `completed_at` | `TIMESTAMP` | Opsional (`NULL`) | Waktu subtask diselesaikan (WIB) |
| `deadline_date` | `DATE` | Opsional (`NULL`) | Target tanggal selesai subtask (WIB) |
| `deadline_time` | `TIME` | Opsional (`NULL`) | Target jam selesai subtask (`HH:MM` WIB); hanya boleh diisi jika `deadline_date` terisi |
| `created_at` | `TIMESTAMP` | Wajib | Waktu data dibuat |
| `updated_at` | `TIMESTAMP` | Wajib | Waktu data diperbarui |

Indeks: `(task_id, parent_id, order_index)` dan `(task_id, user_id)`.

### 1.1b. Tabel `task_activities` (Activity Timeline Tugas)

Menyimpan log aktivitas otomatis (`system`) dan catatan progres manual (`manual_note`) pada satu tugas. Seluruh timestamp dicatat dalam zona waktu `Asia/Jakarta` (WIB).

| Kolom | Tipe Data | Wajib / Opsional | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` (PK) | Wajib | Primary key auto-increment |
| `task_id` | `BIGINT UNSIGNED` (FK) | Wajib | Relasi ke `tasks.id`. `ON DELETE CASCADE`. |
| `user_id` | `BIGINT UNSIGNED` (FK) | Wajib | Relasi ke `users.id`. `ON DELETE CASCADE`. |
| `type` | `ENUM('system','manual_note')` | Wajib | `system` = log otomatis sistem; `manual_note` = catatan progres manual pengguna |
| `action` | `VARCHAR(60)` | Wajib | Kode aksi: `created`, `status_changed`, `subtask_completed`, `subtask_uncompleted`, `deadline_changed`, `google_synced`, `note` |
| `description` | `VARCHAR(255)` | Wajib | Teks Bahasa Indonesia siap tampil di timeline |
| `metadata` | `JSON` | Opsional (`NULL`) | Detail tambahan (status lama→baru, judul subtask, deadline lama→baru) |
| `created_at` | `TIMESTAMP` | Wajib | Waktu aktivitas dicatat (WIB) |
| `updated_at` | `TIMESTAMP` | Wajib | Waktu data diperbarui |

Indeks: `(task_id, created_at)`.

### 1.5. Tabel `google_tokens` (Token Integrasi Google Calendar)

Menyimpan kredensial OAuth 2.0 Google Calendar untuk sinkronisasi event tugas.

| Kolom | Tipe Data | Wajib / Opsional | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` (PK) | Wajib | Primary key auto-increment |
| `user_id` | `BIGINT UNSIGNED` (FK) | Wajib | Relasi ke `users.id`. Unique. `ON DELETE CASCADE`. Satu token per user. |
| `access_token` | `TEXT` | Wajib | Access token Google OAuth (disimpan terenkripsi) |
| `refresh_token` | `TEXT` | Opsional (`NULL`) | Refresh token Google OAuth (disimpan terenkripsi) |
| `expires_at` | `TIMESTAMP` | Wajib | Waktu kedaluwarsa access token |
| `calendar_id` | `VARCHAR(255)` | Wajib | ID kalender Google (default: `primary`) |
| `email` | `VARCHAR(255)` | Opsional (`NULL`) | Email akun Google yang terhubung |
| `created_at` | `TIMESTAMP` | Wajib | Waktu data dibuat |
| `updated_at` | `TIMESTAMP` | Wajib | Waktu data diperbarui |

### 1.6. Tabel `push_subscriptions` (Langganan Web Push)

Menyimpan endpoint PushSubscription browser milik setiap user untuk pengiriman Web Push Notification.

| Kolom | Tipe Data | Wajib / Opsional | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` (PK) | Wajib | Primary key auto-increment |
| `user_id` | `BIGINT UNSIGNED` (FK) | Wajib | Relasi ke `users.id`. `ON DELETE CASCADE`. |
| `endpoint` | `VARCHAR(512)` | Wajib | URL endpoint push dari browser. Unique. |
| `p256dh` | `VARCHAR(255)` | Wajib | Kunci enkripsi publik (`keys.p256dh`) |
| `auth` | `VARCHAR(255)` | Wajib | Secret autentikasi (`keys.auth`) |
| `created_at` | `TIMESTAMP` | Wajib | Waktu subscription dibuat |
| `updated_at` | `TIMESTAMP` | Wajib | Waktu data diperbarui |

### 1.7. Tabel `notification_preferences` (Preferensi Notifikasi)

Menyimpan preferensi pengingat per user (satu baris per `user_id`).

| Kolom | Tipe Data | Wajib / Opsional | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` (PK) | Wajib | Primary key auto-increment |
| `user_id` | `BIGINT UNSIGNED` (FK) | Wajib | Relasi ke `users.id`, **unique**. `ON DELETE CASCADE`. |
| `push_enabled` | `BOOLEAN` | Wajib | Sakelar server-side Web Push. Default `true`. |
| `journal_reminder_enabled` | `BOOLEAN` | Wajib | Pengingat pengisian jurnal. Default `true`. |
| `journal_reminder_time` | `TIME` | Wajib | Jam pengingat jurnal WIB. Default `17:00`. |
| `deadline_h1_enabled` | `BOOLEAN` | Wajib | Pengingat deadline H-1. Default `true`. |
| `deadline_h2_enabled` | `BOOLEAN` | Wajib | Pengingat deadline 2 jam. Default `true`. |
| `last_journal_reminder_date` | `DATE` | Opsional (`NULL`) | Penanda anti-duplikat pengingat jurnal per hari (WIB) |
| `created_at` | `TIMESTAMP` | Wajib | Waktu data dibuat |
| `updated_at` | `TIMESTAMP` | Wajib | Waktu data diperbarui |

### 1.8. Tabel `custom_holidays` (Tanggal Merah Custom)

Menyimpan tanggal merah tambahan milik user (mis. libur kantor) yang ditandai dari panel detail Kalender. Satu baris per kombinasi `user_id` + `date`.

| Kolom | Tipe Data | Wajib / Opsional | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` (PK) | Wajib | Primary key auto-increment |
| `user_id` | `BIGINT UNSIGNED` (FK) | Wajib | Relasi ke `users.id`. `ON DELETE CASCADE`. |
| `date` | `DATE` | Wajib | Tanggal merah (`YYYY-MM-DD`). Unique per `user_id`. |
| `created_at` | `TIMESTAMP` | Wajib | Waktu data dibuat |
| `updated_at` | `TIMESTAMP` | Wajib | Waktu data diperbarui |

### 1.2. Tabel `journals` (Jurnal Harian / Logbook)

Menyimpan catatan aktivitas harian PKL. Kolom kendala dan solusi bersifat opsional.

| Kolom | Tipe Data | Wajib / Opsional | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` (PK) | Wajib | Primary key auto-increment |
| `user_id` | `BIGINT UNSIGNED` (FK) | Wajib | Relasi ke `users.id`. `ON DELETE CASCADE`. |
| `task_id` | `BIGINT UNSIGNED` (FK) | Opsional (`NULL`) | Relasi ke `tasks.id` milik user yang sama. Menggunakan `ON DELETE SET NULL` |
| `activity_date` | `DATE` | Wajib | Tanggal kegiatan. Default menggunakan tanggal hari ini berdasarkan WIB |
| `title` | `VARCHAR(200)` | Wajib | Judul atau fokus kegiatan harian |
| `description` | `TEXT` | Wajib | Rincian pekerjaan yang dilakukan |
| `issue` | `TEXT` | Opsional (`NULL`) | Kendala yang ditemui |
| `solution` | `TEXT` | Opsional (`NULL`) | Solusi atas kendala |
| `created_at` | `TIMESTAMP` | Wajib | Waktu data dibuat |
| `updated_at` | `TIMESTAMP` | Wajib | Waktu data diperbarui |

### 1.3. Tabel `journal_attachments` (Bukti Dokumentasi)

Menyimpan satu atau beberapa lampiran foto atau screenshot yang terhubung dengan entri jurnal.

| Kolom | Tipe Data | Wajib / Opsional | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` (PK) | Wajib | Primary key auto-increment |
| `journal_id` | `BIGINT UNSIGNED` (FK) | Wajib | Relasi ke `journals.id`. Menggunakan `ON DELETE CASCADE` |
| `file_path` | `VARCHAR(255)` | Wajib | Path penyimpanan file gambar di Laravel Storage |
| `caption` | `VARCHAR(255)` | Opsional (`NULL`) | Keterangan singkat gambar |
| `created_at` | `TIMESTAMP` | Wajib | Waktu file diunggah |
| `updated_at` | `TIMESTAMP` | Wajib | Waktu data diperbarui |

### 1.4. Tabel `tags` dan `journal_tag` (Label / Kategori)

Digunakan untuk memberikan label atau kategori pada jurnal, seperti `Frontend`, `Backend`, `Meeting`, `Debugging`, dan `Revisi`.

**Tabel `tags`**

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| `id` | `BIGINT UNSIGNED` (PK) | Primary key auto-increment |
| `user_id` | `BIGINT UNSIGNED` (FK) | Relasi ke `users.id`. `ON DELETE CASCADE`. |
| `name` | `VARCHAR(50)` | Nama tag. Unique per `user_id`. |
| `slug` | `VARCHAR(60)` | Slug tag. Unique per `user_id`. |
| `created_at` | `TIMESTAMP` | Waktu data dibuat |
| `updated_at` | `TIMESTAMP` | Waktu data diperbarui |

**Tabel `journal_tag`**

Tabel pivot untuk menghubungkan jurnal dengan tag menggunakan relasi many-to-many.

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| `journal_id` | `BIGINT UNSIGNED` (FK) | Relasi ke `journals.id` |
| `tag_id` | `BIGINT UNSIGNED` (FK) | Relasi ke `tags.id` |

Ketentuan:
- Primary key gabungan: (`journal_id`, `tag_id`).
- Foreign key `journal_id` menggunakan `ON DELETE CASCADE`.
- Foreign key `tag_id` menggunakan `ON DELETE CASCADE`.

---

## 2. Logika Bisnis dan Aturan Perhitungan

### 2.1. Prioritas Otomatis Berdasarkan Deadline

Sistem menentukan tingkat urgensi tugas secara otomatis berdasarkan tanggal deadline.

Perhitungan hanya diterapkan pada tugas aktif dengan kondisi:

`status != 'done'`

Rumus perhitungan:

```text
diff_days = deadline_date - today_wib
```

Keterangan:
- `diff_days`: Selisih hari antara deadline dan tanggal hari ini.
- `today_wib`: Tanggal saat ini berdasarkan zona waktu `Asia/Jakarta`.

**Kategori urgensi:**

| Urgensi | Kondisi | Keterangan |
|---|---|---|
| `urgent` | `diff_days <= 2` | Deadline hari ini, besok, dua hari lagi, atau sudah terlewat |
| `soon` | `3 <= diff_days <= 7` | Deadline dalam 3 sampai 7 hari |
| `scheduled` | `deadline_date IS NULL` atau `diff_days > 7` | Belum memiliki deadline atau deadline lebih dari 7 hari |

**Urutan tampilan tugas:**

1. `urgent`
2. `soon`
3. `scheduled`

Urutan tambahan dalam setiap kelompok:
1. `deadline_date ASC` (tanggal terdekat ditampilkan lebih dahulu, `NULL` di posisi paling bawah).
2. `priority` berdasarkan urutan `high` → `medium` → `low`.

Catatan: Urgensi merupakan hasil perhitungan otomatis dan tidak mengubah nilai kolom `priority` pada database.

### 2.2. Rentang Waktu Rekap (WIB)

Sistem menyediakan tiga jenis periode rekap jurnal.

| Periode | Parameter | Rentang Tanggal |
|---|---|---|
| Harian | `daily` | Tanggal hari ini |
| Mingguan | `weekly` | Senin sampai Minggu pada pekan berjalan |
| Bulanan | `monthly` | Tanggal 1 sampai hari terakhir bulan berjalan |

Ketentuan:
- Semua tanggal dihitung berdasarkan `Asia/Jakarta`.
- Periode mingguan dimulai pada hari Senin dan berakhir pada hari Minggu.
- Periode bulanan mengikuti jumlah hari pada bulan terkait.
- Parameter `date` digunakan sebagai tanggal acuan untuk menentukan periode rekap.

---

## 3. Kontrak Endpoint REST API (`/api/v1`)

### 3.1. Format Respons Standar

Seluruh endpoint menggunakan format respons JSON berikut:

```json
{
  "success": true,
  "message": "Pesan status",
  "data": {},
  "meta": {}
}
```

Keterangan:
- `success`: Status keberhasilan permintaan (`true` atau `false`).
- `message`: Pesan informasi dari server.
- `data`: Data hasil permintaan atau objek respons.
- `meta`: Metadata tambahan (misalnya pagination pada endpoint daftar).

**Autentikasi:** Seluruh endpoint di bawah ini dilindungi middleware `auth:sanctum` dan hanya mengakses data milik user yang sedang login, **kecuali** endpoint publik `auth/google/redirect` dan `auth/google/callback`. Request tanpa session valid menghasilkan `401`. Resource milik user lain menghasilkan `404`.

---

### 3.1.1. Standar Pagination (Endpoint Daftar)

Semua endpoint yang mengembalikan daftar (list) mendukung pagination dengan parameter query berikut:

| Parameter | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `page` | `integer` | Tidak | `1` | Nomor halaman (minimal `1`). |
| `per_page` | `integer` | Tidak | `10` | Jumlah item per halaman (minimal `1`, maksimal `100`). |

**Aturan Validasi:**
- Nilai `per_page` di luar rentang `1–100` ditolak dengan status `422` (Unprocessable Entity) dan pesan validasi yang jelas.
- Mengubah nilai `per_page` atau mengubah filter/periode/pencarian **wajib mereset** posisi halaman ke `page = 1`.

**Format Metadata Pagination pada Respons:**

```json
{
  "success": true,
  "message": "Daftar berhasil dimuat",
  "data": [...],
  "meta": {
    "current_page": 1,
    "per_page": 10,
    "total": 42,
    "last_page": 5,
    "from": 1,
    "to": 10
  }
}
```

Keterangan:
- `current_page`: Halaman yang sedang ditampilkan.
- `per_page`: Jumlah item per halaman yang diterapkan.
- `total`: Total seluruh data (tanpa filter pagination).
- `last_page`: Nomor halaman terakhir.
- `from`: Indeks data pertama pada halaman ini (1-based).
- `to`: Indeks data terakhir pada halaman ini (1-based).

### 3.1.2. Autentikasi Google & Profil

**GET `/api/v1/auth/google/redirect`** *(publik)*

Membuat URL otorisasi Google OAuth 2.0 dengan scope `openid`, `email`, `profile`, dan `https://www.googleapis.com/auth/calendar.events`. State CSRF disimpan di session.

Data yang dikembalikan:
- `auth_url`: URL lengkap halaman persetujuan Google.

**GET `/api/v1/auth/google/callback`** *(publik)*

Callback OAuth Google. Menukar authorization code, membuat/memperbarui user, menyimpan token Google Calendar, lalu login session.

Parameter query:
- `code` (string, wajib)
- `state` (string, wajib; harus cocok dengan cache `google_oauth_state:{state}` yang berlaku 10 menit dan langsung dihapus setelah dipakai)

Respons:
- Sukses: redirect `302` ke `{FRONTEND_URL}/#profil?login=success`.
- Gagal: redirect `302` ke `{FRONTEND_URL}/#login?error={message}`.

**Deployment produksi:** base URL `https://carin.hleven.my.id/api/v1`, OAuth callback `https://carin.hleven.my.id/api/v1/auth/google/callback`, `SANCTUM_STATEFUL_DOMAINS=carin.hleven.my.id`, `SESSION_DOMAIN=carin.hleven.my.id`, `SESSION_SECURE_COOKIE=true`, dan CORS `https://carin.hleven.my.id` dengan credentials.

**GET `/api/v1/auth/me`**

Mengambil data akun aktif dan status Google Calendar.

Data yang dikembalikan:
- `user`: `id`, `name`, `email`, `avatar_url`, `password_set` (boolean — `true` bila user sudah menyetel password login).
- `google`: `connected`, `email`, `calendar_id`, `error` (opsional).

**POST `/api/v1/auth/login`** *(publik, rate-limit)*

Login email+password (pelengkap Google), session guard sama dengan alur OAuth. Maksimal 5 percobaan gagal per kombinasi email+IP per menit (`429`); kegagalan selalu membalas `401` dengan pesan generik `Email atau password salah.` agar keberadaan akun tidak bocor. Akun yang belum menyetel password selalu gagal.

Body: `email` (wajib, format email), `password` (wajib, string).

Respons sukses (`200`): `success`, `message`, `data.user` (`id`, `name`, `email`, `avatar_url`, `password_set`).

**POST `/api/v1/auth/register`** *(publik, rate-limit 5/menit per IP)*

Membuat akun baru (email+password) lalu auto-login session. Tanpa verifikasi email: `email_verified_at` tetap null, `google_id` null. Login Google dengan email sama menyatu ke akun yang sama (match `google_id` → `email`).

Body: `name` (wajib, string, max 100), `email` (wajib, email, unik — duplikat balas `422` pesan `Email sudah terdaftar.`), `password` (wajib, min. 8, `password_confirmation` wajib cocok).

Respons sukses (`200`): `success`, `message`, `data.user` (`id`, `name`, `email`, `avatar_url`, `password_set: true`). Percobaan ke-6 per menit per IP → `429`.

**POST `/api/v1/auth/password`** *(login session, throttle 6/menit)*

Membuat atau mengubah password login user aktif; hash bcrypt. Percobaan dibatasi 6 request per menit per user (`429`).

Body: `password` (wajib, min. 8, `password_confirmation` wajib cocok), `current_password` (wajib hanya bila user sudah punya password — rule `current_password`).

Respons sukses (`200`): `data.password_set = true`.

**POST `/api/v1/auth/logout`**

Mengakhiri session login. Token Google Calendar tetap tersimpan agar login berikutnya tidak memerlukan setup ulang; pemutusan token dilakukan melalui `POST /api/v1/google/disconnect`.

---

### 3.2. Dashboard dan Rekap

**GET `/api/v1/dashboard`**

Mengambil ringkasan aktivitas dan progres pengguna berdasarkan periode tertentu.

Parameter query:

| Parameter | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `period` | `string` | Opsional | `daily`, `weekly`, atau `monthly` |
| `date` | `date` | Opsional | Tanggal acuan dengan format `YYYY-MM-DD` |

Data yang dikembalikan:
- Status jurnal hari ini.
- Jumlah hari aktif.
- Total entri jurnal.
- Progres pengerjaan tugas.
- Daftar jurnal sesuai periode.
- Daftar tugas aktif yang diurutkan berdasarkan urgensi deadline.

**GET `/api/v1/recaps/export`**

Mengunduh rekap aktivitas dalam format Excel (`.xlsx`).

Parameter query:

| Parameter | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `period` | `string` | Wajib | `weekly` atau `monthly` |
| `date` | `date` | Opsional | Tanggal acuan dengan format `YYYY-MM-DD` |

Ketentuan:
- Rekap mingguan mencakup Senin sampai Minggu; rekap bulanan mencakup tanggal 1 sampai akhir bulan (WIB).
- Response berupa workbook `.xlsx` dengan 3 worksheet: **Ringkasan**, **Jurnal**, dan **Tugas**.
- **Ringkasan:** metadata periode & zona waktu WIB, kartu KPI berbasis rumus Excel dinamis, tabel rekap status tugas & distribusi tag, serta grafik pie/bar.
- **Jurnal:** tanggal, judul, rincian, tag, tugas tertaut, jumlah bukti foto, waktu input WIB, dan baris total.
- **Tugas:** judul, deskripsi, deadline tanggal & jam WIB, prioritas, status, progres checklist, perulangan, dan status sinkronisasi Google Calendar.
- Seluruh data dibatasi `user_id` yang sedang login; tugas ikut diekspor bila `deadline_date` berada pada periode atau `created_at` jatuh pada periode.
- Styling mengikuti palet hangat Carin (`#1A2421` banner, `#5C7057` header tabel, `#EEF2EB` highlight/total, `#FAF9F6` zebra) dengan freeze panes, auto-filter, conditional formatting status/prioritas, lebar kolom otomatis, dan page setup A4 Landscape (fit 1 halaman lebar).

### 3.3. Jurnal Harian (`journals`)

**GET `/api/v1/journals`**

Mengambil riwayat jurnal beserta relasi task, tags, dan attachments.

Parameter query:

| Parameter | Tipe | Keterangan |
|---|---|---|
| `search` | `string` | Pencarian berdasarkan judul atau deskripsi jurnal |
| `tag` | `string` | Filter berdasarkan tag |
| `from` | `date` | Filter tanggal mulai |
| `to` | `date` | Filter tanggal akhir |
| `page` | `integer` | Nomor halaman (default `1`, minimal `1`). |
| `per_page` | `integer` | Jumlah item per halaman (default `10`, min `1`, max `100`). |

Urutan data:
- `activity_date DESC`
- `id DESC`

Respons mengandung `meta` pagination (lihat **Standar Pagination**).

**GET `/api/v1/journals/{id}`**

Mengambil detail satu entri jurnal berdasarkan ID.

Data mencakup:
- Informasi jurnal.
- Task yang terhubung.
- Daftar tags.
- Daftar attachments.

**POST `/api/v1/journals`**

Membuat entri jurnal baru.

Content-Type: `multipart/form-data`

| Parameter | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `activity_date` | `date` | Ya | Tanggal kegiatan |
| `title` | `string` | Ya | Judul jurnal |
| `description` | `string` | Ya | Rincian aktivitas |
| `task_id` | `integer` | Tidak | ID tugas terkait |
| `issue` | `string` | Tidak | Kendala yang ditemukan |
| `solution` | `string` | Tidak | Solusi atas kendala |
| `tags[]` | `array` | Tidak | Daftar ID tag |
| `attachments[]` | `file[]` | Tidak | Daftar file dokumentasi |
| `captions[]` | `string[]` | Tidak | Keterangan masing-masing lampiran |

**POST `/api/v1/journals/{id}`**

Memperbarui entri jurnal yang sudah ada.

Menggunakan method spoofing:

```text
_method=PUT
```

Content-Type: `multipart/form-data`

Ketentuan:
- Memperbarui informasi jurnal.
- Menambahkan foto dokumentasi baru.
- Memperbarui caption lampiran.
- Memperbarui relasi tags.
- Lampiran lama tetap dipertahankan kecuali dihapus melalui endpoint penghapusan lampiran.

**DELETE `/api/v1/journals/{id}`**

Menghapus entri jurnal berdasarkan ID.

Ketentuan:
- Data jurnal dihapus dari database.
- Seluruh data lampiran terkait ikut dihapus melalui relasi cascade.
- File fisik lampiran di Laravel Storage juga harus dihapus.

**DELETE `/api/v1/journal-attachments/{id}`**

Menghapus satu foto dokumentasi berdasarkan ID lampiran.

Ketentuan:
- Data lampiran dihapus dari database.
- File fisik terkait di Laravel Storage juga dihapus.
- Entri jurnal utama tetap dipertahankan.

**GET `/api/v1/journal-attachments/{id}/file`**

Menyajikan file foto lampiran jurnal untuk pratinjau atau unduhan.

Parameter query:

| Parameter | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `download` | `integer/boolean` | Tidak | `0`/kosong untuk inline pratinjau; `1` untuk unduhan |

Ketentuan:
- Memakai `auth:sanctum`; hanya lampiran dari jurnal milik `user_id` yang login.
- Lampiran user lain, `file_path` eksternal/berbahaya (mis. `../`, `://`, path absolut), atau file yang tidak ada menghasilkan `404`.
- Respons memakai `Cache-Control: private, no-store`.
- Nama unduhan: `bukti-<slug-judul-tugas-atau-jurnal>-<YYYY-MM-DD>-<id>.<ext>`.

### 3.4. Manajemen Tag (`tags`)

**GET `/api/v1/tags`**

Mengambil daftar tag beserta jumlah jurnal yang terhubung.

Parameter query:

| Parameter | Tipe | Keterangan |
|---|---|---|
| `page` | `integer` | Nomor halaman (default `1`, minimal `1`). |
| `per_page` | `integer` | Jumlah item per halaman (default `10`, min `1`, max `100`). |

Data yang dikembalikan:
- `id`: ID tag.
- `name`: Nama tag.
- `slug`: Slug tag.
- `journals_count`: Jumlah jurnal yang menggunakan tag ini.

Respons mengandung `meta` pagination (lihat **Standar Pagination**).

**POST `/api/v1/tags`**

Membuat tag baru.

| Parameter | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `name` | `string` | Ya | Nama tag yang ingin dibuat |

**PUT `/api/v1/tags/{id}`**

Memperbarui nama tag.

| Parameter | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `name` | `string` | Ya | Nama baru untuk tag |

**DELETE `/api/v1/tags/{id}`**

Menghapus tag.

Ketentuan:
- Data tag dihapus dari database.
- Relasi pada tabel pivot `journal_tag` dihapus secara otomatis.
- Data jurnal utama **tetap dipertahankan**.

### 3.5. Kalender Interaktif (`calendar`)

**GET `/api/v1/calendar`**

Mengambil ringkasan aktivitas jurnal dan deadline tugas berdasarkan bulan tertentu.

Parameter query:

| Parameter | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `month` | `string` | Wajib | Bulan yang ingin ditampilkan dengan format `YYYY-MM` |

Data yang dikembalikan untuk setiap tanggal:
- `is_custom_holiday`: Menandakan apakah tanggal ditandai merah oleh user (`custom_holidays`).
- `has_journal`: Menandakan apakah terdapat jurnal pada tanggal tersebut.
- `journal_count`: Jumlah jurnal pada tanggal tersebut.
- `journals`: Daftar jurnal pada tanggal tersebut, termasuk `task`, `tags`, dan `attachments` (`id`, `journal_id`, `file_path`, `caption`, `file_url`) untuk kebutuhan Pop-up Detail Jurnal.
- `deadlines`: Daftar tugas yang memiliki deadline pada tanggal tersebut.

**POST `/api/v1/calendar/red-dates/toggle`**

Menandai/membatalkan tanggal merah custom (libur kantor dkk) milik user yang login. Tanggal merah custom menghilangkan indikator "hari kerja kosong" di grid Kalender dan menonaktifkan pengingat jurnal harian (`notifications:journal`) pada tanggal tersebut.

Body (JSON):

| Field | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `date` | `string` | Wajib | Tanggal dengan format `YYYY-MM-DD` |

Respons `200`: `data.date`, `data.is_custom_holiday` (`true` saat ditandai, `false` saat dibatalkan). Format tanggal salah → `422`.

### 3.5. Manajemen Tugas (`tasks`)

**GET `/api/v1/tasks`**

Mengambil daftar tugas beserta jumlah jurnal yang terhubung.

Parameter query:

| Parameter | Tipe | Keterangan |
|---|---|---|
| `status` | `string` | Filter berdasarkan status: `todo`, `in_progress`, atau `done` |
| `urgency` | `string` | Filter berdasarkan urgensi: `urgent`, `soon`, atau `scheduled` |
| `search` | `string` | Pencarian berdasarkan judul atau deskripsi tugas |
| `month` | `string` | Filter tugas berdasarkan bulan `deadline_date` dengan format `YYYY-MM` (acuan `Asia/Jakarta`). Tugas dengan `deadline_date = NULL` tetap disertakan. |
| `page` | `integer` | Nomor halaman (default `1`, minimal `1`). |
| `per_page` | `integer` | Jumlah item per halaman (default `10`, min `1`, max `100`). |

Data yang dikembalikan:
- Informasi tugas.
- Deadline tugas.
- Prioritas.
- Status pengerjaan.
- `journals_count`: Jumlah jurnal yang terhubung dengan tugas.

**Catatan Filter Bulan:** `month` memakai format `YYYY-MM` dan dihitung dengan zona waktu `Asia/Jakarta`. Nilai yang tidak valid ditolak dengan status `422`. Filter hanya membatasi tugas yang memiliki `deadline_date` pada bulan tersebut; tugas tanpa deadline tetap ditampilkan agar tetap terjangkau dari Dashboard.

Respons mengandung `meta` pagination (lihat **Standar Pagination**).

**POST `/api/v1/tasks`**

Membuat tugas baru.

Content-Type: `application/json`

| Parameter | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `title` | `string` | Ya | Judul tugas |
| `description` | `string` | Tidak | Deskripsi tugas |
| `deadline_date` | `date` | Tidak | Tanggal deadline |
| `priority` | `string` | Tidak | `low`, `medium`, atau `high` |
| `status` | `string` | Tidak | `todo`, `in_progress`, atau `done` |
| `subtasks` | `array` | Tidak | Checklist awal saat membuat tugas baru: `subtasks.*.title` (wajib), `subtasks.*.is_completed`, `subtasks.*.deadline_date` (`YYYY-MM-DD`), `subtasks.*.deadline_time` (`HH:MM`, hanya jika `deadline_date` terisi) |

**PUT `/api/v1/tasks/{id}`**

Memperbarui informasi tugas atau status pengerjaan.

Ketentuan:
- Status yang diperbolehkan: `todo`, `in_progress`, dan `done`.
- Ketika status berubah menjadi `done`, sistem mengisi `completed_at` dengan waktu penyelesaian.
- Ketika status berubah dari `done` menjadi status aktif, `completed_at` dikosongkan (`NULL`).
- Perubahan deadline akan memengaruhi perhitungan urgensi secara otomatis.

**DELETE `/api/v1/tasks/{id}`**

Menghapus tugas berdasarkan ID.

Ketentuan:
- Data tugas dihapus dari database.
- Jurnal yang sebelumnya terhubung tetap dipertahankan.
- Nilai `task_id` pada jurnal terkait diubah menjadi `NULL` melalui relasi `ON DELETE SET NULL`.
- Seluruh subtask ikut terhapus melalui `ON DELETE CASCADE`.

**Subtask/Checklist:** `GET /api/v1/tasks/{task}/subtasks`, `POST /api/v1/tasks/{task}/subtasks` (`title`, `parent_id` opsional, `order_index` opsional, `deadline_date` opsional, `deadline_time` opsional `HH:MM` — hanya boleh diisi jika `deadline_date` terisi; dinormalisasi ke `YYYY-MM-DD`/`HH:MM` WIB), `PUT /api/v1/tasks/{task}/subtasks/{subtask}`, `POST /api/v1/tasks/{task}/subtasks/{subtask}/toggle`, `POST /api/v1/tasks/{task}/subtasks/reorder`, `DELETE /api/v1/tasks/{task}/subtasks/{subtask}`. Seluruh endpoint hanya mengakses data milik `user_id` yang login. Saat semua root subtask selesai, status tugas otomatis menjadi `done`. Target tanggal/jam selesai subtask ikut dicantumkan pada deskripsi event Google Calendar.

**Activity Timeline:** `GET /api/v1/tasks/{task}/activities` (query `limit`, default `5`, nilai `all` untuk seluruh aktivitas; respons memuat `meta.total`), `POST /api/v1/tasks/{task}/activities` (`description` wajib, maks 255 karakter; otomatis `type=manual_note` dengan waktu WIB), `DELETE /api/v1/tasks/{task}/activities/{activity}` (hanya untuk `type=manual_note` milik user yang login; selain itu `404`). Log otomatis (`type=system`) dicatat saat tugas dibuat, status berubah, progres subtask berubah, deadline diubah, atau tersinkron ke Google Calendar. Endpoint daftar tugas tidak memuat aktivitas sehingga pagination default `10` tidak terpengaruh.

**Foto Terkait Tugas:** `GET /api/v1/task-attachments/{id}/file?download=0|1` menyajikan file `journal_attachments` dari jurnal yang tertaut ke tugas (`journals.task_id`). Tanpa `download` (atau `download=0`) file ditampilkan inline untuk pratinjau; `download=1` memaksa unduhan dengan nama file `bukti-<slug-judul-tugas>-<YYYY-MM-DD>-<id>.<ext>` (tanggal jurnal, WIB). Endpoint memakai `auth:sanctum`; lampiran milik user lain, `file_path` eksternal, atau file yang tidak ada di disk `public` menghasilkan `404`. `GET /api/v1/tasks/{id}` memuat `journals.attachments` (`id`, `journal_id`, `file_path`, `caption`, `file_url`) untuk kebutuhan Detail Tugas.

---

### 3.6. Integrasi Google Calendar (`google`)

Integrasi Google Calendar aktif otomatis setelah login Google berhasil. Seluruh endpoint di bawah memakai token milik user yang sedang login.

**GET `/api/v1/google/status`**

Memeriksa status koneksi Google Calendar.

Parameter query: Tidak ada.

Data yang dikembalikan:
- `connected`: Boolean, apakah Google Calendar sudah terhubung.
- `email`: Email akun Google yang terhubung (jika `connected: true`).
- `calendar_id`: ID kalender Google yang digunakan.
- `error`: String (opsional), pesan error jika koneksi gagal (misal: token expired, refresh token tidak tersedia, gagal refresh).

**Endpoint lama `/api/v1/google/auth` dan `/api/v1/google/callback` dihapus** dan digantikan oleh `/api/v1/auth/google/redirect` serta `/api/v1/auth/google/callback` (lihat 3.1.2).

**POST `/api/v1/google/disconnect`**

Memutus koneksi Google Calendar dan menghapus token yang tersimpan.

Parameter query: Tidak ada.

Data yang dikembalikan:
- Pesan konfirmasi pemutusan koneksi.

**POST `/api/v1/google/sync-all`**

Sinkronisasi manual seluruh tugas aktif yang belum memiliki `google_event_id` ke Google Calendar, sekaligus memperbarui event lama agar memiliki `reminders.overrides` popup 1440 &120 menit (backfill setelah deploy).

Parameter query: Tidak ada.

Data yang dikembalikan:
- `success`: Jumlah tugas yang berhasil disinkronkan.
- `failed`: Jumlah tugas yang gagal disinkronkan.
- `errors`: Array of objects dengan `task_id`, `task_title`, `error` untuk setiap tugas yang gagal.

---

### 3.7. Notifikasi & Pengingat (`push`, `notification-preferences`)

**Konfigurasi VAPID:** isi `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, dan `VAPID_SUBJECT=mailto:admin@carin.local` di `backend/.env`, lalu jalankan `php artisan config:clear`. Public key di-`trim` dan divalidasi Base64URL P-256 (65 byte setelah decode, diawali `0x04`); bila salah satu kunci kosong atau public key tidak valid, `GET /api/v1/push/public-key` dan `POST /api/v1/push/test` mengembalikan `503`.

**GET `/api/v1/push/public-key`**

Mengembalikan VAPID public key untuk `PushManager.subscribe()`.

Data yang dikembalikan:
- `publicKey`: VAPID public key (base64url).

**POST `/api/v1/push/subscribe`**

Menyimpan/memperbarui subscription Web Push milik user yang login.

Body:

| Field | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `endpoint` | `string` | Wajib | URL endpoint PushSubscription |
| `keys.p256dh` | `string` | Wajib | Kunci enkripsi publik |
| `keys.auth` | `string` | Wajib | Secret autentikasi |

Ketentuan: upsert berdasarkan `endpoint` unique; hanya milik `user_id` yang login.

**POST `/api/v1/push/unsubscribe`**

Menghapus subscription berdasarkan `endpoint` (idempoten; menghapus yang tidak ada tetap dianggap sukses).

**POST `/api/v1/push/test`**

Mengirim notifikasi uji `{title:"Uji Notifikasi Carin", ...}` ke semua subscription user. `422` bila belum ada subscription.

**GET `/api/v1/notification-preferences`**

Mengambil preferensi notifikasi user (auto-create baris default bila belum ada):
`push_enabled`, `journal_reminder_enabled`, `journal_reminder_time`, `deadline_h1_enabled`, `deadline_h2_enabled`, `last_journal_reminder_date`.

**PUT `/api/v1/notification-preferences`**

Memperbarui preferensi. Field boolean opsional + `journal_reminder_time` format `HH:MM` (WIB).

**Aturan scheduler (WIB):**
- `notifications:journal`: Senin–Jumat, jendela `[jam, jam+5 menit]`, skip bila jurnal hari ini sudah ada, marker `last_journal_reminder_date`.
- `notifications:deadline`: tugas `status != 'done'`, jendela ±5 menit terhadap `deadlineAt-24jam` dan `deadlineAt-2jam` (`deadlineAt` = deadline_date+deadline_time, atau `23:59:59` bila tanpa jam), marker `reminder_h1_sent_at`/`reminder_h2_sent_at`.
- Endpoint push basi (`404`/`410`) dihapus dari `push_subscriptions`.

---

## 4. Relasi Antar Tabel

Struktur relasi database Carin:

```text
users
  |
  | 1 : N
  +--> tasks
  +--> journals
  +--> tags
  +--> push_subscriptions
  +--> notification_preferences (1 : 1)
  +--> google_tokens (1 : 1)

tasks
  |
  | 1 : N
  |
  +--> subtasks (self-referencing via parent_id)
  |
journals
  |
  | 1 : N
  |
journal_attachments

journals
  |
  | N : N
  |
tags
```

Keterangan relasi:

| Relasi | Jenis | Aturan Penghapusan |
|---|---|---|
| `users` → `tasks` | One-to-Many | `ON DELETE CASCADE` |
| `users` → `journals` | One-to-Many | `ON DELETE CASCADE` |
| `users` → `tags` | One-to-Many | `ON DELETE CASCADE` |
| `users` → `google_tokens` | One-to-One | `ON DELETE CASCADE` |
| `tasks` → `subtasks` | One-to-Many (self) | `ON DELETE CASCADE` pada parent_id & task_id |
| `tasks` → `journals` | One-to-Many | `ON DELETE SET NULL` |
| `journals` → `journal_attachments` | One-to-Many | `ON DELETE CASCADE` |
| `journals` ↔ `tags` | Many-to-Many | `ON DELETE CASCADE` pada kedua foreign key pivot |

---

## 5. Riwayat Perubahan Dokumen

| Versi | Perubahan |
|---|---|
| `v1.0` | Pembuatan skema database `db_carin`, meliputi tabel `tasks`, `journals`, `journal_attachments`, `tags`, dan `journal_tag`. Menentukan aturan prioritas deadline, rentang waktu rekap WIB, serta kontrak endpoint REST API `/api/v1`. |
| `v1.1` | Penambahan kontrak CRUD Tag (`/api/v1/tags`) dan endpoint kalender (`/api/v1/calendar`). |
| `v1.2` | Penambahan standarisasi pagination pada seluruh endpoint daftar (`page`, `per_page` default `10`, max `100`), metadata pagination respons (`meta`), dan aturan reset halaman ke 1 saat parameter filter berubah. |
| `v1.3` | Penambahan kolom `deadline_time` (opsional) dan `google_event_id` pada tabel `tasks`, tabel `google_tokens` untuk integrasi Google Calendar, endpoint `/api/v1/google/*` untuk OAuth 2.0 & sinkronisasi event, serta kolom `deadline_time` opsional (`HH:MM` WIB) pada tugas. |
| `v1.4` | Penambahan parameter `month` (`YYYY-MM`, WIB) pada `GET /api/v1/tasks` untuk filter daftar tugas per bulan di Dashboard; tugas tanpa `deadline_date` tetap disertakan dan pagination tetap berlaku. |
| `v1.5` | Penambahan autentikasi Google (login + otorisasi Google Calendar dalam satu alur OAuth 2.0), tabel `users.google_id`/`avatar_url`, `user_id` pada `tasks`/`journals`/`tags`/`google_tokens`, unique tag per user, endpoint `auth/google/redirect`, `auth/google/callback`, `auth/me`, `auth/logout`, proteksi `auth:sanctum`, serta isolasi data per user. Endpoint `google/auth` dan `google/callback` lama dihapus. |
| `v1.6` | Penambahan tabel `subtasks` (nested checklist dengan `parent_id`, `is_completed`, `order_index`), endpoint `/api/v1/tasks/{task}/subtasks*` (list/create/update/toggle/reorder/delete), auto-complete tugas saat semua root subtask selesai, checklist pada deskripsi event Google Calendar, dan progress bar kartu tugas di frontend. |
| `v1.7` | Penambahan kolom perulangan pada `tasks` (`is_recurring`, `recurrence_type`, `recurrence_days`, `recurrence_end_date`, `recurrence_parent_id`, `is_recurring_instance`) dengan parameter `is_recurring`/`recurrence_type`/`recurrence_days`/`recurrence_end_date` pada `POST`/`PUT /api/v1/tasks`; instance digenerate 30 hari ke depan (WIB) dan RRULE ditambahkan pada event Google Calendar. |
| `v1.8` | Penambahan tabel `task_activities` (Activity Timeline: `type` system/manual_note, `action`, `description`, `metadata`, WIB) beserta endpoint `/api/v1/tasks/{task}/activities*` (list dengan `limit` default 5 atau `all`, tambah catatan manual, hapus catatan manual milik sendiri). Log otomatis tercatat saat tugas dibuat, status/subtask/deadline berubah, dan tersinkron ke Google Calendar. Pagination daftar tugas default `10` tidak berubah. |
| `v1.9` | Penambahan kolom `deadline_date` dan `deadline_time` (opsional, WIB) pada tabel `subtasks` untuk target tanggal & jam selesai tiap checklist; parameter `subtasks[]` pada `POST /api/v1/tasks` agar checklist langsung tersimpan saat tugas baru dibuat; target selesai subtask ikut dicantumkan di deskripsi event Google Calendar. |
| `v1.10` | Penambahan endpoint `GET /api/v1/task-attachments/{id}/file?download=0|1` untuk pratinjau/unduh foto dari lampiran jurnal yang tertaut ke tugas, dengan isolasi `user_id` dan nama file bersih; `GET /api/v1/tasks/{id}` memuat `journals.attachments`. Tanpa tabel/migrasi baru; pagination default `10` dan WIB tidak berubah. |
| `v1.11` | Penambahan endpoint `GET /api/v1/journal-attachments/{id}/file?download=0|1` untuk pratinjau/unduh foto jurnal dengan isolasi `user_id`, guard path traversal, dan nama file bersih; payload `GET /api/v1/calendar` memuat `journals.attachments` untuk Pop-up Detail Jurnal. Tanpa tabel/migrasi baru; pagination default `10` dan WIB tidak berubah. |
| `v1.12` | Export `GET /api/v1/recaps/export` dirombak menjadi workbook `.xlsx` 3 worksheet (Ringkasan, Jurnal, Tugas) dengan PhpSpreadsheet: KPI rumus dinamis, grafik, data tugas/progres/perulangan/Google Calendar, styling hangat, freeze panes, auto-filter, conditional formatting, lebar kolom otomatis, dan page setup A4 Landscape. Hanya data `user_id` yang login; tanpa tabel/migrasi baru, pagination default `10` dan WIB tidak berubah. |
| `v1.13` | Penambahan modul Notifikasi & Pengingat: tabel `push_subscriptions` & `notification_preferences`, kolom marker `tasks.reminder_h1_sent_at`/`reminder_h2_sent_at`, endpoint `/api/v1/push/*` dan `/api/v1/notification-preferences`, command scheduler WIB (`notifications:journal`, `notifications:deadline`), serta `reminders.overrides` popup 1440/120 menit pada event Google Calendar (termasuk backfill via `sync-all`). Isolasi `user_id`, pagination default `10`, dan zona waktu `Asia/Jakarta` tidak berubah. |
| `v1.14` | Catatan konfigurasi VAPID: `VAPID_SUBJECT` default `mailto:admin@carin.local`, wajib `config:clear` setelah mengisi kunci; endpoint publik-kunci/uji mengembalikan `503` bila kunci belum lengkap. Tidak ada perubahan struktur tabel maupun kontrak endpoint. |
| `v1.15` | Transisi deployment ke `https://carin.hleven.my.id`: base API produksi, callback OAuth, Sanctum stateful domain, cookie HTTPS, dan CORS credentials. Tidak ada perubahan struktur tabel, kontrak endpoint, pagination `10`, maupun WIB. |
| `v1.16` | Validasi `state` OAuth memakai cache single-use 10 menit (`google_oauth_state:{state}`), bukan session, agar callback cross-site tidak gagal saat cookie session hilang; session login tetap dibuat lewat middleware `web`. |
| `v1.17` | Penambahan tabel `custom_holidays` (tanggal merah custom per user), endpoint `POST /api/v1/calendar/red-dates/toggle`, field `is_custom_holiday` pada payload `GET /api/v1/calendar`, dan pengecualian pengingat jurnal harian pada tanggal merah custom. Pagination default `10` dan WIB tidak berubah. |
| `v1.18` | Login email+password pelengkap Google: endpoint publik `POST /api/v1/auth/login` (rate-limit 5 gagal/menit per email+IP, pesan kegagalan generik), endpoint `POST /api/v1/auth/password` (hash bcrypt, `current_password` wajib saat user sudah punya password), dan field `password_set` pada `GET /api/v1/auth/me`. Identitas menyatu di tabel `users` (login password = akun Google sama); tanpa registrasi publik, skema tabel, pagination `10`, dan WIB tidak berubah. |
| `v1.19` | Register publik: endpoint `POST /api/v1/auth/register` (buat akun + auto-login, rate-limit 5 request/menit per IP, email duplikat `422`) dan form Daftar di LoginPage (toggle Masuk ↔ Daftar). `email_verified_at` tetap null (tanpa verifikasi email), merge Google via match `email` tidak berubah; skema tabel, pagination `10`, dan WIB tidak berubah. |
