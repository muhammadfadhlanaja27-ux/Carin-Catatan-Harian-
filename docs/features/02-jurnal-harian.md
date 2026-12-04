# 02-jurnal-harian.md — Form Pencatatan Harian & Riwayat Jurnal

Dokumen ini mendefinisikan spesifikasi fitur **Form Pencatatan Harian & Riwayat Jurnal** pada aplikasi PWA **Carin**. Acuan global, *design system*, zona waktu (`Asia/Jakarta` / WIB), serta skema data merujuk pada `AGENTS.md` dan `SCHEMA_API.md` (`db_carin`).

---

## 1. Tujuan Fitur
Menyediakan alur pencatatan kegiatan harian PKL yang cepat, ringkas, dan tidak membebani saat diisi rutin di HP maupun laptop, sekaligus memudahkan penelusuran riwayat catatan lama.

---

## 2. Komponen & Tampilan UI
Mengikuti *design system* **Carin** (`#F7F6F2` canvas, `#FFFFFF` dan `#EEF2EB` card, `#E6E4DD` border, `#1A2421` / `#222624` aksen utama):

1. **Form Pencatatan Harian (Wajib di Depan + Opsional *Collapsible*):**
   - **Bagian Wajib (tampil langsung sejak form dibuka):**
     - **Tanggal Kegiatan (`activity_date`):** *Default* ke tanggal hari ini (`Asia/Jakarta`), bisa diubah (misalnya saat mengisi dari Kalender Interaktif atau mengisi jurnal yang tertinggal).
     - **Judul Kegiatan (`title`):** Ringkasan singkat fokus pekerjaan hari itu.
     - **Rincian Pekerjaan (`description`):** Uraian poin atau narasi pekerjaan yang dilakukan.
     - **Tautkan ke Tugas (`task_id` — opsional cepat):** *Dropdown* pilihan tugas aktif (`status != 'done'`) agar catatan terhubung dengan progres tugas tertentu.
   - **Bagian Opsional (*Collapsible* / *Accordion* tertutup secara *default*):**
     - **Kendala & Solusi (`issue` & `solution`):** Dapat dibuka saat ada kendala teknis/non-teknis dan solusi yang diterapkan.
     - **Bukti Dokumentasi (`attachments[]` & `captions[]`):** Mendukung unggah satu atau beberapa file gambar (*screenshot*/foto) beserta keterangan singkat (*caption*) opsional per gambar dan *preview* sebelum disimpan.
     - **Tag / Kategori (`tags[]`):** Pilihan *chip*/label kategori (seperti `Frontend`, `Backend`, `Meeting`, `Debugging`, `Revisi`) atau input tag baru.
2. **Daftar Riwayat Jurnal:**
   - Menampilkan entri jurnal yang sudah tersimpan secara kronologis terbaru (`activity_date DESC, id DESC`), lengkap dengan tanggal, judul, cuplikan rincian, *badge* tugas terkait, *tag*, dan jumlah/thumbnail dokumentasi.
   - Dilengkapi kolom pencarian kata kunci, filter rentang tanggal (`from` – `to`), dan filter berdasarkan `tag`.
   - Mendukung aksi buka detail/edit dan hapus entri jurnal. Klik pada kartu jurnal membuka **Pop-up Detail Jurnal**; tombol Edit/Hapus/thumbnail/accordion di kartu tidak memicu pop-up tersebut.
3. **Pop-up Detail Jurnal:**
   - Menampilkan tanggal kegiatan (format Indonesia), waktu pencatatan (`created_at`) dalam WIB, judul, rincian pekerjaan, tag, tugas tertaut beserta status, serta kendala/solusi bila ada.
   - Menampilkan galeri foto bukti dokumentasi dengan *caption*, *lightbox* (Lens pada perangkat pointer halus), tombol unduh per foto dengan nama file bersih, dan fallback “Gagal dimuat” bila gambar tidak dapat dimuat.
   - Menyediakan tombol **Tutup** dan **Edit**; tombol Edit menutup detail lalu membuka form edit jurnal. Detail dapat dibuka dari Dashboard, Riwayat Jurnal, dan panel tanggal Kalender.

---

## 3. Aturan Validasi & Logika
1. **Validasi Wajib:**
   - `activity_date`: wajib, format tanggal valid (`YYYY-MM-DD`).
   - `title`: wajib, maksimal `200` karakter.
   - `description`: wajib, berupa teks rincian pekerjaan.
2. **Validasi Opsional:**
   - `task_id`: opsional, harus merujuk ke `tasks.id` yang valid jika diisi.
   - `issue` & `solution`: opsional (`nullable`).
   - `attachments[]`: opsional, format gambar (`jpg`, `jpeg`, `png`, `webp`) dengan batas ukuran wajar per file (maksimal **20 MB** per file; secara otomatis dikompres di klien sebelum diunggah melalui fitur kompresi gambar, sehingga ukuran sesungguhnya biasanya 200–600 KB).
   - `captions[]`: opsional, maksimal `255` karakter per keterangan gambar.
   - `tags[]`: opsional, dapat memilih tag yang sudah ada atau menambahkan tag baru.
3. **Perilaku Form:**
   - Menjaga bagian opsional tetap terlipat secara *default* agar form cepat diisi harian tanpa *scroll* berlebihan.
   - Saat dibuka dari tombol **"Catat Jurnal"** pada suatu tugas atau dari tanggal tertentu di Kalender, nilai `task_id` atau `activity_date` otomatis terisi sesuai konteks tersebut.

---

## 4. Endpoint API Terkait
> Seluruh endpoint memerlukan session login Google (`auth:sanctum`). Jurnal, lampiran, tag, dan `task_id` hanya boleh berasal dari `user_id` yang sama.

- `GET /api/v1/journals?search=&tag=&from=&to=&page=&per_page=`
- `GET /api/v1/journals/{id}`
- `POST /api/v1/journals` (`multipart/form-data`)
- `POST /api/v1/journals/{id}` (`_method=PUT`, `multipart/form-data`)
- `DELETE /api/v1/journals/{id}`
- `DELETE /api/v1/journal-attachments/{id}`
- `GET /api/v1/journal-attachments/{id}/file?download=0|1`

**Catatan Lampiran:** `GET /api/v1/journal-attachments/{id}/file` memakai `auth:sanctum` dan hanya melayani lampiran dari jurnal milik `user_id` yang login. Tanpa `download` (atau `download=0`) file ditampilkan inline untuk pratinjau; `download=1` memaksa unduhan. Lampiran user lain, `file_path` eksternal/berbahaya, atau file yang hilang menghasilkan `404`. Respons memakai `Cache-Control: private, no-store`.

**Catatan Pagination:** Endpoint daftar jurnal mendukung parameter `page` (default `1`) dan `per_page` (default `10`, maksimal `100`). Respons mengandung metadata pagination di `meta` (`current_page`, `per_page`, `total`, `last_page`, `from`, `to`). Mengubah filter, pencarian, atau `per_page` akan mereset halaman ke `1`.

---

## 5. Kriteria Selesai (Acceptance Criteria)
- Jurnal baru dapat disimpan hanya dengan mengisi tanggal, judul, dan rincian pekerjaan tanpa harus mengisi kendala/solusi, dokumentasi, maupun tag.
- Bagian kendala & solusi, bukti dokumentasi, dan tag dapat dibuka/ditutup dengan mulus (*collapsible/accordion*).
- Unggahan satu atau beberapa foto dokumentasi beserta *caption* tersimpan dan tampil kembali saat riwayat/detail jurnal dibuka.
- Pencarian dan filter (kata kunci, tag, rentang tanggal) menyaring daftar riwayat jurnal dengan tepat.
- Edit dan hapus jurnal berjalan lancar serta menghapus file lampiran terkait jika jurnal atau lampiran dihapus.
- Klik kartu jurnal di Dashboard, Riwayat Jurnal, maupun Kalender membuka Pop-up Detail Jurnal tanpa mengganggu aksi Edit/Hapus/pagination.
- Foto pada Detail Jurnal dapat diperbesar, diunduh dengan nama file bersih, dan tetap aman per `user_id`; foto gagal dimuat menampilkan fallback yang rapi.

---

## 6. Log Perubahan
- **v1.0:** Spesifikasi awal Form Pencatatan Harian (bagian wajib di depan, bagian opsional *collapsible* untuk kendala/solusi, bukti dokumentasi, dan tag) serta Riwayat Jurnal untuk **Carin**.
- **v1.1:** Implementasi penuh backend REST API (`/api/v1/journals`, `/api/v1/journal-attachments/{id}`, `/api/v1/tags`), penyimpanan berkas storage, controller & model relation cascade, update via `_method=PUT` (`multipart/form-data`), serta frontend React PWA (`JournalFormPage` dengan accordion opsional tertutup secara default, `JournalHistoryPage` dengan filter pencarian, tag, rentang tanggal, dan modal preview foto).
- **v1.2:** Penambahan fitur pagination dengan selector `per_page` (default 10, min 1, max 100), metadata respons standar, navigasi halaman, dan auto-reset ke halaman 1 saat filter atau ukuran halaman berubah.
- **v1.3:** Form tambah/edit jurnal diubah menjadi modal/pop-up (`JournalFormModal`) yang dapat dibuka dari Dashboard, Riwayat Jurnal, Kalender, dan tombol aksi cepat. Modal dapat ditutup lewat backdrop, tombol tutup, tombol Batal, atau tombol `Escape`; setelah simpan, modal ditutup dan daftar jurnal/kalender langsung dimuat ulang tanpa berpindah rute. Nilai awal `activity_date` dan `task_id` mengikuti konteks tombol asal.
- **v1.4:** Dashboard menampilkan **Daftar Jurnal** per bulan (WIB) melalui rentang `from`/`to` pada `GET /api/v1/journals`, lengkap dengan pagination (`per_page` default `10`) dan reset halaman ke `1` saat tab atau bulan berubah.
- **v1.5:** Modal form dan *accordion* Kendala/Solusi, Bukti Dokumentasi, serta Tag memakai Motion. Modal mengunci scroll halaman dan mengembalikan fokus saat ditutup. Pratinjau gambar bukti dokumentasi memakai *lightbox* Motion dan efek Lens berbasis Motion pada perangkat pointer halus; di perangkat sentuh tetap memakai *lightbox* biasa. Stagger daftar riwayat memakai GSAP dengan cleanup. Logika form, API, dan pagination tidak berubah.
- **v1.6:** Jurnal, lampiran, tag, dan tautan tugas dibatasi per `user_id` akun Google yang login; endpoint dilindungi `auth:sanctum`. Pagination default `10` dan WIB tidak berubah.
- **v1.7:** Penambahan Pop-up Detail Jurnal dari Dashboard, Riwayat Jurnal, dan panel tanggal Kalender; menampilkan data lengkap, tag, tugas tertaut, kendala/solusi, serta galeri foto dengan *lightbox* dan unduhan. Ditambahkan endpoint `GET /api/v1/journal-attachments/{id}/file?download=0|1` dengan isolasi `user_id` dan fallback foto gagal dimuat. Pagination default `10`, filter, dan WIB tidak berubah.