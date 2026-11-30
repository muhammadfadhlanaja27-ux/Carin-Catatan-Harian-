# SCHEMA_API.md — Carin (Pencatatan Harian)

Dokumen ini menjadi acuan struktur database `db_carin` dan kontrak REST API Laravel untuk aplikasi PWA **Carin**.

Seluruh perhitungan tanggal, batas deadline, dan periode rekap menggunakan zona waktu `Asia/Jakarta` (WIB).

---

## 1. Struktur Database (`db_carin`)

### 1.1. Tabel `tasks` (Daftar Tugas & Deadline)

Menyimpan daftar tugas PKL, tanggal deadline, prioritas, dan status pengerjaan.

| Kolom | Tipe Data | Wajib / Opsional | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` (PK) | Wajib | Primary key auto-increment |
| `title` | `VARCHAR(200)` | Wajib | Judul tugas |
| `description` | `TEXT` | Opsional (`NULL`) | Catatan atau detail singkat tugas |
| `deadline_date` | `DATE` | Opsional (`NULL`) | Tanggal batas waktu tugas |
| `priority` | `ENUM('low','medium','high')` | Wajib | Tingkat prioritas tugas. Default: `medium` |
| `status` | `ENUM('todo','in_progress','done')` | Wajib | Status tugas. Default: `todo` |
| `completed_at` | `TIMESTAMP` | Opsional (`NULL`) | Waktu saat tugas diselesaikan (`status = 'done'`) |
| `created_at` | `TIMESTAMP` | Wajib | Waktu data dibuat |
| `updated_at` | `TIMESTAMP` | Wajib | Waktu data diperbarui |

### 1.2. Tabel `journals` (Jurnal Harian / Logbook)

Menyimpan catatan aktivitas harian PKL. Kolom kendala dan solusi bersifat opsional.

| Kolom | Tipe Data | Wajib / Opsional | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` (PK) | Wajib | Primary key auto-increment |
| `task_id` | `BIGINT UNSIGNED` (FK) | Opsional (`NULL`) | Relasi ke `tasks.id`. Menggunakan `ON DELETE SET NULL` |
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
| `name` | `VARCHAR(50)` | Nama tag. Unique |
| `slug` | `VARCHAR(60)` | Slug tag. Unique |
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
  "data": {}
}
```

Keterangan:
- `success`: Status keberhasilan permintaan (`true` atau `false`).
- `message`: Pesan informasi dari server.
- `data`: Data hasil permintaan atau objek respons.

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

Mengunduh rekap jurnal dalam format Excel (`.xlsx`).

Parameter query:

| Parameter | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `period` | `string` | Wajib | `weekly` atau `monthly` |
| `date` | `date` | Opsional | Tanggal acuan dengan format `YYYY-MM-DD` |

Ketentuan:
- Rekap mingguan mencakup Senin sampai Minggu.
- Rekap bulanan mencakup tanggal 1 sampai akhir bulan.
- File diunduh dalam format `.xlsx`.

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

Urutan data:
- `activity_date DESC`
- `id DESC`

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

### 3.4. Manajemen Tag (`tags`)

**GET `/api/v1/tags`**

Mengambil daftar tag beserta jumlah jurnal yang terhubung.

Data yang dikembalikan:
- `id`: ID tag.
- `name`: Nama tag.
- `slug`: Slug tag.
- `journals_count`: Jumlah jurnal yang menggunakan tag ini.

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
- `has_journal`: Menandakan apakah terdapat jurnal pada tanggal tersebut.
- `journal_count`: Jumlah jurnal pada tanggal tersebut.
- `deadlines`: Daftar tugas yang memiliki deadline pada tanggal tersebut.

### 3.5. Manajemen Tugas (`tasks`)

**GET `/api/v1/tasks`**

Mengambil daftar tugas beserta jumlah jurnal yang terhubung.

Parameter query:

| Parameter | Tipe | Keterangan |
|---|---|---|
| `status` | `string` | Filter berdasarkan status: `todo`, `in_progress`, atau `done` |
| `urgency` | `string` | Filter berdasarkan urgensi: `urgent`, `soon`, atau `scheduled` |

Data yang dikembalikan:
- Informasi tugas.
- Deadline tugas.
- Prioritas.
- Status pengerjaan.
- `journals_count`: Jumlah jurnal yang terhubung dengan tugas.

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

---

## 4. Relasi Antar Tabel

Struktur relasi database Carin:

```text
tasks
  |
  | 1 : N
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
| `tasks` → `journals` | One-to-Many | `ON DELETE SET NULL` |
| `journals` → `journal_attachments` | One-to-Many | `ON DELETE CASCADE` |
| `journals` ↔ `tags` | Many-to-Many | `ON DELETE CASCADE` pada kedua foreign key pivot |

---

## 5. Riwayat Perubahan Dokumen

| Versi | Perubahan |
|---|---|
| `v1.0` | Pembuatan skema database `db_carin`, meliputi tabel `tasks`, `journals`, `journal_attachments`, `tags`, dan `journal_tag`. Menentukan aturan prioritas deadline, rentang waktu rekap WIB, serta kontrak endpoint REST API `/api/v1`. |