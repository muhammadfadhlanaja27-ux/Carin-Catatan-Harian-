# Foto Terkait pada Detail Tugas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menampilkan foto dari lampiran jurnal yang tertaut ke tugas (`journals.task_id → journal_attachments`) di Detail Tugas, dengan preview lightbox dan unduhan bernama file bersih lewat endpoint terautentikasi.

**Architecture:** Tanpa tabel/migrasi baru. `TaskController::show` ikut memuat `journals.attachments`; satu endpoint terautentikasi menyajikan file dari disk `public` (inline/download) dengan cek kepemilikan `user_id`; frontend mengambil detail tugas saat modal dibuka lalu merender grid thumbnail + `ImageLightbox`.

**Tech Stack:** Laravel 12 + Sanctum, React 19 + Vite + Tailwind + Motion.

**Spec:** `AGENTS.md`, `SCHEMA_API.md`, `docs/design/DESIGN.md`, `docs/features/04-manajemen-tugas.md`.

## Global Constraints
- Zona waktu tetap `Asia/Jakarta` (WIB).
- Pagination default `10` dan respons daftar tugas tidak berubah.
- Semua endpoint baru `auth:sanctum`; resource milik user lain → `404`.
- Tidak ada tabel/migrasi baru; file di `Storage::disk('public')`.
- UI Bahasa Indonesia, mobile-first, token desain Carin.
- Jangan commit kecuali diminta eksplisit.

## Review Focus
1. Lampiran milik user lain harus `404`.
2. File hilang / `file_path` eksternal harus `404`, bukan `500`.
3. Akses IP LAN memakai path relatif `apiFetch`, bukan `Storage::url()`.
4. Tugas tanpa foto: seksi tidak dirender.
5. Banyak foto: grid responsif, `loading="lazy"`, tanpa fetch per foto.

### Task 1: Muat lampiran jurnal pada detail tugas
**Files:** Modify `backend/app/Http/Controllers/Api/TaskController.php:233-242`; Test `backend/tests/Feature/TaskManagerTest.php`.
**Interfaces:** Produces `GET /api/v1/tasks/{id}` → `data.journals[].attachments[]` (`id`, `journal_id`, `file_path`, `caption`, `file_url`).
- [ ] Test `test_task_detail_includes_linked_journal_attachments` gagal.
- [ ] Implementasi `with('journals.attachments:id,journal_id,file_path,caption')`.
- [ ] Test lulus.

### Task 2: Endpoint file terautentikasi (inline + download)
**Files:** Modify `backend/app/Http/Controllers/Api/JournalAttachmentController.php`, `backend/routes/api.php`; Create `backend/tests/Feature/TaskAttachmentFileTest.php`.
**Interfaces:** `GET /api/v1/task-attachments/{id}/file?download=0|1` → `BinaryFileResponse`; `download=1` → `attachment; filename="bukti-<slug>-<YYYY-MM-DD>-<id>.<ext>"`, else inline; bukan milik user / file tidak ada → `404`.
- [ ] Test gagal (route belum ada).
- [ ] Implementasi method `file(Request $request, int $id): BinaryFileResponse` + route.
- [ ] Seluruh test terkait lulus.

### Task 3: Helper unduhan + tombol download di lightbox
**Files:** Modify `frontend/src/services/api.js`, `frontend/src/components/ui/ImageLightbox.jsx`.
**Interfaces:** `downloadTaskAttachment(attachmentId, fileName): Promise<void>`; `ImageLightbox` menerima `onDownload?`.
- [ ] Implementasi helper `apiFetch('/task-attachments/{id}/file?download=1')` → blob → anchor.
- [ ] Tombol ikon download di header lightbox hanya bila `onDownload`.
- [ ] `npm run lint && npm run build` lulus.

### Task 4: Seksi "Foto Terkait" di Detail Tugas
**Files:** Modify `frontend/src/features/tasks/TaskDetailModal.jsx`.
**Interfaces:** Consumes `fetchTask(id)` + `downloadTaskAttachment`; Produces state `detail`, `selectedPhoto`, `linkedPhotos`.
- [ ] Muat detail saat modal dibuka; `taskData = detail || task`.
- [ ] Render seksi `Foto Terkait` (grid thumbnail, caption, tombol unduh overlay) hanya bila ada foto.
- [ ] `ImageLightbox` dengan `onDownload`.
- [ ] `npm run lint && npm run build` lulus.

### Task 5: Sinkronisasi dokumentasi
**Files:** Modify `docs/features/04-manajemen-tugas.md`, `SCHEMA_API.md`, `AGENTS.md`.
- [ ] Dokumentasikan seksi Foto Terkait + log v2.4.
- [ ] Dokumentasikan endpoint + payload `task.show` + riwayat v1.10.
- [ ] Tambah log perubahan AGENTS.md.
- [ ] Verifikasi konsistensi dokumen.

## Verifikasi Akhir
- [ ] `cd backend && php artisan test --filter='TaskAttachmentFileTest|TaskManagerTest|JournalTest'`.
- [ ] `cd frontend && npm run lint && npm run build`.
- [ ] Manual: preview/unduh, isolasi user lain, akses LAN.
