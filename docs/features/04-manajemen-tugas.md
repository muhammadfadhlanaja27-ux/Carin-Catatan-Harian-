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
   - **Tanggal Deadline (`deadline_date` — opsional):** Pemilih tanggal batas waktu.
   - **Prioritas (`priority` — wajib, default `medium`):** Pilihan `low`, `medium`, atau `high`.
   - **Status (`status` — wajib, default `todo`):** Pilihan `todo`, `in_progress`, atau `done`.
2. **Filter & Pengelompokan Daftar Tugas:**
   - Filter berdasarkan status (`Semua`, `Todo`, `In Progress`, `Done`) dan urgensi *deadline* (`Semua`, `Mendesak`, `Segera`, `Terjadwal`).
   - Setiap kartu/baris tugas menampilkan: judul, deskripsi singkat, tanggal *deadline* & sisa hari, *badge* urgensi/prioritas, *badge* status, jumlah jurnal terkait (`journals_count`), aksi ubah status cepat / edit / hapus, dan tombol **"Catat Jurnal"** untuk membuat entri jurnal yang langsung tertaut ke tugas tersebut (`task_id`).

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
3. **Relasi ke Jurnal Harian:**
   - Tugas dapat ditautkan pada satu atau beberapa entri jurnal (`journals.task_id`).
   - Jika tugas dihapus, entri jurnal yang sudah tertaut tetap tersimpan dan nilai `task_id` pada jurnal tersebut menjadi `NULL` (`ON DELETE SET NULL`).

---

## 4. Endpoint API Terkait
- `GET /api/v1/tasks?status=&urgency=`
- `POST /api/v1/tasks`
- `PUT /api/v1/tasks/{id}`
- `DELETE /api/v1/tasks/{id}`

---

## 5. Kriteria Selesai (Acceptance Criteria)
- Tugas baru dapat dibuat dengan judul wajib serta tanggal *deadline*, prioritas, dan status opsional/bawaan.
- Perubahan status ke `done` mengisi `completed_at` dan memperbarui tampilan daftar tugas aktif di Dashboard.
- Filter status dan urgensi *deadline* bekerja sesuai aturan zona waktu `Asia/Jakarta`.
- Tombol **"Catat Jurnal"** pada tugas membuka form jurnal dengan tugas tersebut otomatis terpilih.
- Penghapusan tugas tidak menghapus riwayat jurnal yang pernah menautkannya.

---

## 6. Log Perubahan
- **v1.0:** Spesifikasi awal Manajemen Tugas & Deadline (CRUD tugas, status `todo`/`in_progress`/`done`, urgensi *deadline* otomatis, filter, dan tautan ke jurnal harian) untuk **Carin**.
- **v1.1:** Implementasi penuh backend REST API (`/api/v1/tasks` dengan filter `status`, `urgency`, dan `search`), pengurutan prioritas otomatis WIB (`urgent` -> `soon` -> `scheduled`, `deadline_date ASC`, `priority`), integrasi `completed_at`, cascade `ON DELETE SET NULL`, dan frontend React PWA (`TaskListView`, `TaskFilterBar`, `TaskCardFull`, `TaskFormModal`) terintegrasi pada subtab Jurnal & Tugas.