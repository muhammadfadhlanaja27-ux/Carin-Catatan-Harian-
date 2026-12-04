# Pop-up Detail Jurnal + Preview/Download Foto — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Klik kartu/item jurnal membuka pop-up Detail Jurnal berisi data lengkap, tag, tugas tertaut, dan galeri foto dengan lightbox + unduhan bernama bersih.

**Architecture:** Modal frontend memakai objek jurnal yang sudah dimuat daftar (`GET /journals` memuat task, tags, attachments). Foto memakai endpoint terautentikasi baru `GET /api/v1/journal-attachments/{id}/file?download=0|1` yang memakai ulang `JournalAttachmentController::file` (cek `user_id`, guard path traversal, `Cache-Control: private, no-store`). Tidak ada tabel/migrasi baru.

**Tech Stack:** Laravel 12 + Sanctum, React 19 + Vite + Tailwind + Motion (`ModalShell`, `ImageLightbox`, `Lens`).

**Spec:** `AGENTS.md`, `SCHEMA_API.md`, `docs/design/DESIGN.md`, `docs/features/02-jurnal-harian.md`, `docs/features/01-dashboard-rekap.md`, `docs/features/03-kalender.md`.

## Global Constraints
- `user_id` isolation: endpoint `auth:sanctum`, resource user lain -> `404`.
- WIB `Asia/Jakarta`: tanggal kegiatan dan waktu pencatatan (`created_at`) tampil WIB.
- Pagination default `10`, filter, dan alur edit/hapus tidak berubah.
- Mobile-first; desktop memakai layout lega; token warna/radius/spacing DESIGN.
- Bahasa Indonesia; tombol minimal **Tutup** dan **Edit**.
- Tidak ada commit kecuali diminta.

## Review Focus
1. Escape saat lightbox terbuka hanya menutup lightbox, bukan Detail Jurnal.
2. Klik Edit/Hapus/accordion/thumbnail tidak memicu buka-detail (stopPropagation).
3. Konten panjang di HP tetap bisa di-scroll; modal tidak melebihi viewport.
4. Jurnal tanpa foto / foto gagal dimuat tetap rapi.
5. Foto user lain via URL attachment -> `404`; akses LAN memakai path relatif API.

### Task 1: Endpoint file lampiran jurnal

**Files:**
- Modify: `backend/routes/api.php`
- Create: `backend/tests/Feature/JournalAttachmentFileTest.php`

- [ ] Tulis test gagal: owner bisa preview, user lain `404`.
- [ ] Jalankan test, pastikan gagal.
- [ ] Tambah `Route::get('/journal-attachments/{id}/file', ...)`.
- [ ] Jalankan test terkait, pastikan lulus.

### Task 2: Helper API

**Files:**
- Modify: `frontend/src/services/api.js`

- [ ] Tambah `getJournalAttachmentFileUrl(attachmentId)`.
- [ ] Tambah `downloadJournalAttachment(attachmentId, fileName)` dan ekstrak helper blob privat.
- [ ] Verifikasi `npm run lint && npm run build`.

### Task 3: Komponen `JournalDetailModal`

**Files:**
- Create: `frontend/src/features/journals/JournalDetailModal.jsx`

- [ ] Modal `max-w-2xl max-h-[90vh]`, konten `min-h-0 overflow-y-auto`.
- [ ] Tanggal, waktu dicatat WIB, judul, deskripsi, tugas, tag, kendala/solusi.
- [ ] Galeri foto auth + caption + unduh + fallback gagal muat.
- [ ] Lightbox dengan `onDownload`; Escape hanya menutup lightbox.
- [ ] Footer Tutup dan Edit.
- [ ] Verifikasi lint/build.

### Task 4: Integrasi klik kartu di tiga permukaan

**Files:**
- Modify: `frontend/src/features/journals/components/JournalCard.jsx`
- Modify: `frontend/src/features/journals/JournalHistoryPage.jsx`
- Modify: `frontend/src/features/dashboard/components/DashboardListSection.jsx`
- Modify: `frontend/src/features/calendar/CalendarPage.jsx`
- Modify: `frontend/src/features/calendar/components/CalendarDetailPanel.jsx`

- [ ] `JournalCard` prop `onOpenDetail`; stopPropagation pada semua kontrol interaktif.
- [ ] Integrasi Dashboard, Jurnal & Tugas, dan Kalender.
- [ ] Verifikasi lint/build + manual checklist.

### Task 5: Sinkronisasi dokumentasi

**Files:**
- Modify: `docs/features/02-jurnal-harian.md`
- Modify: `docs/features/01-dashboard-rekap.md`
- Modify: `docs/features/03-kalender.md`
- Modify: `SCHEMA_API.md`
- Modify: `AGENTS.md`

- [ ] Dokumentasikan Detail Jurnal, endpoint, perilaku klik, log versi.

## Verifikasi Akhir
- [ ] `cd backend && php artisan test --filter='JournalAttachmentFileTest|JournalTest|TaskAttachmentFileTest'`
- [ ] `cd frontend && npm run lint && npm run build`
- [ ] Manual: detail dari Dashboard/Jurnal/Kalender, edit/hapus, lightbox + unduh, jurnal tanpa foto, foto rusak, user lain 404, akses IP LAN.

**Catatan teknis:** File fisik tetap di disk `public`; akses langsung `/storage/...` masih mungkin bila URL diketahui. Migrasi disk privat dicatat sebagai pekerjaan lanjutan.
