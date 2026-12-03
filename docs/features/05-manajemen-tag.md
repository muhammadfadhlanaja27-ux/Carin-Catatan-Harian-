# Spesifikasi Fitur: 05 — CRUD Manajemen Tag

## 1. Tujuan Fitur
Memberikan kemampuan penuh **Create, Read, Update, dan Delete (CRUD)** untuk **Tag** pada aplikasi **Carin**, sehingga pengguna dapat mengelola daftar tag yang dipakai pada pencatatan jurnal harian (termasuk bagian opsional *collapsible* tag/kategori pada form jurnal) secara konsisten, bersih, dan terstruktur tanpa menambah fitur di luar ruang lingkup inti Carin.

---

## 2. Ruang Lingkup & Batasan (Scope)
- **Termasuk dalam fitur ini:**
  - Melihat daftar tag yang tersedia (beserta jumlah pemakaian pada jurnal bila relevan).
  - Membuat tag baru (nama tag, *slug* atau normalisasi penamaan yang rapi, serta warna/aksen opsional yang selaras dengan *design system* Carin).
  - Mengubah (rename / edit) tag yang sudah ada sehingga perubahan tercermin pada jurnal yang terkait.
  - Menghapus tag dengan konfirmasi yang jelas serta penanganan aman pada relasi jurnal terkait (misalnya melepas relasi di tabel pivot tanpa menghapus data jurnal).
  - Integrasi pemilihan/penambahan tag pada **Form Pencatatan Harian & Riwayat Jurnal** (`02-jurnal-harian.md`).
- **Di luar ruang lingkup (Dilarang ditambahkan):**
  - Fitur generator draf laporan PKL otomatis, sistem multi-role/multi-user, atau modul baru di luar 4 fitur utama + CRUD Tag ini.

---

## 3. Aturan Bisnis, Validasi & Zona Waktu
- **Zona Waktu Acuan:** Seluruh stempel waktu (*timestamps*) dan filter tanggal/rekap yang berkaitan dengan data di `db_carin` mengikuti zona waktu **`Asia/Jakarta` (WIB)**.
- **Validasi Nama Tag:**
  - Wajib diisi (`required`), berupa teks singkat, tidak kosong setelah di-*trim*.
  - Cegah duplikasi nama tag yang sama persis (case-insensitive / normalisasi spasi) agar daftar tag tidak berantakan.
  - Berikan pesan validasi dan notifikasi antarmuka dalam **bahasa Indonesia** yang jelas.
- **Penghapusan Tag:**
  - Meminta konfirmasi sebelum menghapus.
  - Jika tag sedang dipakai di satu atau lebih entri jurnal, tampilkan informasi jumlah jurnal terkait dan pastikan penghapusan tag hanya melepas tautan tag tersebut tanpa menghapus catatan jurnal.

---

## 4. Kontrak Data & Endpoint API (`db_carin`)
Selaraskan dengan struktur aktual pada `SCHEMA_API.md`:
- Tabel utama tag (`tags` dengan kolom `id`, `user_id`, `name`, `slug`, `created_at`, `updated_at`) dan relasi ke jurnal (tabel pivot `journal_tag`).
- Tag bersifat unik **per user**: kombinasi `(user_id, name)` dan `(user_id, slug)`. Seluruh endpoint tag memerlukan login Google (`auth:sanctum`) dan hanya mengakses tag milik user aktif.
- Operasi standar REST API di bawah `/api/v1`:
  - `GET /api/v1/tags?page=&per_page=` — mengambil daftar tag (mendukung pagination, default `per_page=10`).
  - `POST /api/v1/tags` — membuat tag baru.
  - `PUT /api/v1/tags/{id}` atau `PATCH /api/v1/tags/{id}` — memperbarui tag.
  - `DELETE /api/v1/tags/{id}` — menghapus tag.

---

## 5. Desain & Pengalaman Pengguna (Mobile-First & Desktop)
- Mengikuti palet dan gaya antarmuka pada `docs/design/DESIGN.md`: latar belakang `#F7F6F2`, permukaan kartu `#FFFFFF` dan `#EEF2EB`, garis batas `#E6E4DD`, serta aksen utama `#1A2421` / `#222624`.
- Responsif untuk layar HP (*mobile-first*, mudah dijangkau jempol) maupun laptop/desktop, dengan label dan pesan dalam bahasa Indonesia.

---

## 6. Kriteria Penerimaan (Acceptance Criteria)
1. Pengguna dapat menambah tag baru dan langsung melihatnya pada daftar tag maupun pilihan tag di form jurnal harian.
2. Pengguna dapat mengedit nama tag dan melihat pembaruan tersebut tersimpan di `db_carin` serta tampil pada riwayat/form jurnal.
3. Pengguna dapat menghapus tag setelah konfirmasi tanpa merusak data jurnal yang sebelumnya memakai tag tersebut.
4. Input kosong atau duplikat ditolak dengan pesan validasi bahasa Indonesia yang jelas.
5. Dokumentasi (`docs/features/05-manajemen-tag.md`, `SCHEMA_API.md`, dan `AGENTS.md`) sudah disinkronkan.

---

## 7. Log Perubahan Dokumen
- **2026-11-30:** Pembuatan spesifikasi awal fitur `05-manajemen-tag.md` untuk menambahkan CRUD Tag ke Carin.
- **2026-11-30:** Implementasi penuh CRUD Tag (backend Laravel API, feature tests, dan frontend React modal tag manager).
- **2026-11-30:** Penambahan fitur pagination pada daftar tag dengan pengaturan `per_page` (default 10) dan bypass `all=true` untuk dropdown form.
- **2026-12-01:** Modal Kelola Tag memakai Motion (enter/exit, backdrop, Escape) tanpa mengubah CRUD, pagination, atau data tag.
- **2026-12-01:** Modal mengunci scroll halaman dan mengembalikan fokus ke elemen pemicu saat ditutup.
- **2026-12-03:** Tag dibatasi per `user_id` dengan unique `(user_id, name)` dan `(user_id, slug)`; endpoint dilindungi `auth:sanctum`. Pagination default `10` tidak berubah.