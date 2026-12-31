# Fitur Tambahan Carin (Infinite Scroll, Ekspor, Hapus Akun, Dark Mode, Streak) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menambah 5 fitur yang sudah disetujui user: infinite scroll list jurnal/tugas, ekspor data ZIP, hapus akun, dark mode, streak+heatmap dashboard.

**Architecture:** Backend Laravel bertambah 1 controller baru (Export) + 1 method di AuthController (delete account) + perluasan respons DashboardController. Frontend React+Vite: hook infinite scroll dipakai ulang di 3 list view, refactor warna ke CSS variable untuk dark mode, komponen baru StreakHeatmap + ExportSection + dialog hapus akun.

**Tech Stack:** Laravel 11 (PHPUnit), React 18 + Vite + Tailwind (oxlint; tanpa test runner frontend), ZipArchive (ext-zip terpasang lokal).

**Spec:** `docs/superpowers/specs/2026-12-31-fitur-tambahan-design.md`

## Global Constraints

- Baseline test backend: **129 test / 594 assertions** — suite akhir harus ≥ itu dan 0 gagal (`cd backend && php artisan test`).
- Frontend wajib `npm run lint` (oxlint) 0 error dan `npm run build` 0 error sebelum commit tiap task frontend.
- Jangan commit artefak `backend/public/*` (sudah untracked; jangan `git add -f`).
- `AGENTS.md` terproteksi: jangan disentuh kecuali user menyuruh di pesan itu.
- Jangan baca `.env`, token, atau kredensial. Dilarang baca password hash/token di DB.
- Semua penanggalan/zona: **WIB (Asia/Jakarta)**.
- Commit: conventional, bahasa Indonesia, satu commit per task kecuali disebut lain.
- Push/deploy HANYA bila user memerintahkan di pesan itu.
- Ekspor & hapus akun memakai route yang sudah ada polanya: `Route::middleware('auth:sanctum')` di `backend/routes/api.php` prefix `v1`.

## Review Focus

1. **Akun Google-only (password null) harus tetap bisa hapus akun** — konfirmasi hanya ketik email; test: user password null → `deleteAccount` sukses.
2. **Hapus akun harus menghapus file lampiran di disk** (`Storage::disk('public')`, kolom `file_path`) — test: buat lampiran, hapus akun, assert `Storage::disk('public')->missing($path)`.
3. **Ekspor dengan data kosong** harus tetap menghasilkan ZIP valid berisi `data.json` (array kosong) — test: user tanpa jurnal/tugas → 200, `zip` bisa dibuka, `data.json` valid JSON.
4. **Dark mode harus mempertahankan alpha Tailwind** — kelas `bg-light-outline-variant/60` wajib tetap bekerja → warna config memakai format `rgb(var(--token) / <alpha-value>)`, bukan string `var()` polos.
5. **Streak batas tengah malam WIB** — jurnal jam 23:30 WIB tanggal kemarin tidak menghitung sebagai hari ini; test pakai `Carbon::setTestNow` pada jam 00:15 WIB.
6. **Infinite scroll tidak boleh fetch ganda** saat scroll cepat (guard `loading`) dan berhenti di halaman terakhir — test manual + assert state di komponen.

---

### Task 1: Infinite scroll — ganti navigasi halaman di 3 list view

**Files:**
- Create: `frontend/src/hooks/useInfiniteScroll.js` (buat direktori `hooks/` bila belum ada)
- Modify: `frontend/src/features/dashboard/components/DashboardListSection.jsx`
- Modify: `frontend/src/features/journals/JournalHistoryPage.jsx`
- Modify: `frontend/src/features/tasks/TaskListView.jsx`
- Test: tidak ada test runner frontend → verifikasi = lint + build + langkah browser manual

**Interfaces:**
- Consumes: `meta` (`current_page`, `last_page`, `total`, `from`, `to`, `per_page`) yang sudah dikirim API; state `page`, `setPage`, `loading` yang sudah ada di ketiga komponen.
- Produces: `const sentinelRef = useInfiniteScroll({ hasMore, loading, onLoadMore })` — `hasMore: boolean`, `onLoadMore: () => void` (panggil `setPage(p => p + 1)`), return `sentinelRef` (ref React untuk elemen sentinel). Elemen list sekarang **menumpuk item** (append), bukan mengganti.

Catatan: ketiga komponen saat ini me-**replace** `items` saat `page` berubah dan render `<Pagination>` prev/next. Ubah jadi: state `items` di-append saat `page > 1` (simpan `itemsRef` atau functional update saat fetch sukses), render `<Pagination>` **tanpa** tombol prev/next (komponen `Pagination` jangan diedit — pakai prop baru `hideNav` opsional ATAU render hanya bagian range+per-hal secara inline; pilihan implementer, yang penting prev/next hilang dari 3 view ini dan `TagManagerModal` tidak berubah). Sentinel `<div ref={sentinelRef} />` di ugu list; teks "Semua data sudah tampil" saat `!hasMore`.

- [ ] **Step 1: Tulis `useInfiniteScroll.js`**

Signature persis di atas; isi: `useEffect` membuat `IntersectionObserver` (rootMargin `200px`) yang memanggil `onLoadMore()` saat terlihat && `hasMore` && `!loading`; cleanup disconnect. Tanpa dependency library.

- [ ] **Step 2: Integrasi ke `DashboardListSection.jsx`**

Ganti handler prev/next → append logic pada fetch sukses (`setItems(prev => page === 1 ? data : [...prev, ...data])`), sentinel + teks akhir, sembunyikan nav prev/next.

- [ ] **Step 3: Integrasi ke `JournalHistoryPage.jsx` dan `TaskListView.jsx`**

Pola sama. Keduanya punya state `search`/filter — saat filter berubah, reset ke `page=1` dan **ganti** list (bukan append) — pertahankan perilaku reset yang sudah ada via dependency array yang sudah ada.

- [ ] **Step 4: Verifikasi**

```bash
cd frontend && npm run lint && npm run build
```
Expected: 0 error.

- [ ] **Step 5: Verifikasi browser manual**

`npm run preview` (atau produksi via vault login), buka Jurnal & Tugas: scroll ke bawah → request `page=2` muncul dan item bertambah tanpa klik; scroll cepat bolak-balik → hanya 1 request per halaman; di halaman terakhir muncul "Semua data sudah tampil"; ulangi di tab Daftar Tugas dan Daftar Aktivitas dashboard. Screenshot bukti.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/hooks/useInfiniteScroll.js frontend/src/features/dashboard/components/DashboardListSection.jsx frontend/src/features/journals/JournalHistoryPage.jsx frontend/src/features/tasks/TaskListView.jsx
git commit -m "feat: infinite scroll pengganti navigasi halaman pada list jurnal dan tugas"
```

---

### Task 2: Ekspor data penuh (ZIP)

**Files:**
- Create: `backend/app/Http/Controllers/Api/ExportController.php`
- Create: `backend/tests/Feature/ExportTest.php`
- Modify: `backend/routes/api.php` (di dalam blok `auth:sanctum`, setelah `Route::get('/recaps/export', ...)`)
- Modify: `frontend/src/services/api.js`
- Create: `frontend/src/features/profile/components/ExportSection.jsx`
- Modify: `frontend/src/features/profile/ProfilePage.jsx` (render `<ExportSection>` setelah `<PasswordSection>`)

**Interfaces:**
- Produces: `GET /v1/auth/export` → 200 `application/zip` (filename `carin-export-YYYY-MM-DD.zip`), berisi `data.json` + `lampiran/<file>`. Throttle `5,1`.
- `data.json` shape: `{ exported_at, user: {id,name,email,created_at}, journals: [...], tasks: [...], subtasks: [...], task_activities: [...], tags: [...], notification_preferences: {...} }` — **tanpa** `password`, token, atau field rahasia apa pun.
- Frontend: `exportData(): Promise<Blob>` di `api.js` (GET `/auth/export`, `responseType blob`); `ExportSection` = kartu profil "Ekspor Data" + tombol "Unduh ZIP" (state loading, toast sukses/gagal, pola sama dengan section lain).
- Lampiran ikut: semua baris `journal_attachments` dan `task_attachments` user → file dari `Storage::disk('public')` disalin ke `lampiran/` di zip (nama unik `<id>_<basename>`), kolom aslinya tetap di `data.json` agar bisa dicocokkan.

- [ ] **Step 1: Tulis test yang gagal** (`ExportTest.php`)

```php
public function test_export_returns_valid_zip_with_data_and_attachments(): void  // user dgn 1 jurnal+bola lampiran asli → 200, content-type zip, zip berisi data.json + lampiran/, data.json punya journals[0] dan TIDAK punya key 'password'
public function test_export_works_with_empty_data(): void                        // user tanpa data → 200, data.json = {journals: [], tasks: [], ...}
public function test_export_requires_auth(): void                                // tanpa sesi → 401
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `cd backend && php artisan test --filter=ExportTest` — Expected: FAIL (route 404).

- [ ] **Step 3: Implement `ExportController::export(Request $request): StreamedResponse`**

Validasi `ZipArchive` tersedia (kalau tidak → 500 pesan jelas; ext-zip sudah terpasang). Kumpulkan relasi user (eager load), tulis `data.json` + salin lampiran yang ada di disk (file hilang → lewati, jangan gagal), stream zip via `php://temp`. Route: `Route::get('/auth/export', [ExportController::class, 'export'])->middleware('throttle:5,1');`

- [ ] **Step 4: Jalankan test, pastikan lulus**

Run: `cd backend && php artisan test --filter=ExportTest` — Expected: PASS. Lalu `php artisan test` penuh: 132/132 (129+3).

- [ ] **Step 5: Frontend `ExportSection.jsx` + `exportData()`**

Ikuti pola `PasswordSection`. Unduh via `URL.createObjectURL(blob)` + anchor click, filename dari `Content-Disposition` bila ada.

- [ ] **Step 6: Verifikasi** — `cd frontend && npm run lint && npm run build` (0 error) + uji browser: klik Unduh ZIP → file terunduh, buka, `data.json` valid.

- [ ] **Step 7: Commit**

```bash
git add backend/app/Http/Controllers/Api/ExportController.php backend/tests/Feature/ExportTest.php backend/routes/api.php frontend/src/services/api.js frontend/src/features/profile/components/ExportSection.jsx frontend/src/features/profile/ProfilePage.jsx
git commit -m "feat: ekspor data penuh ZIP (data.json + lampiran) dari profil"
```

---

### Task 3: Hapus akun (hard delete + konfirmasi ketik email)

**Files:**
- Create: `backend/tests/Feature/DeleteAccountTest.php`
- Modify: `backend/app/Http/Controllers/Api/AuthController.php` (method baru `deleteAccount`)
- Modify: `backend/routes/api.php` (blok `auth:sanctum`, setelah `/auth/password`)
- Modify: `frontend/src/services/api.js` (`deleteAccount(email)`)
- Modify: `frontend/src/features/profile/ProfilePage.jsx` (section Akun: tombol merah "Hapus akun permanen" → modal konfirmasi)

**Interfaces:**
- Produces: `DELETE /v1/auth/account` body `{email: string}` → 200 `{success, message}`; email tidak cocok → 422 `errors.email` ("Email tidak cocok."); throttle `3,1`.
- Penghapusan (urut aman): file lampiran (`journal_attachments`, `task_attachments` via `Storage::disk('public')`) → baris lampiran → jurnal → subtask → activities → tugas → tags → notification_preferences → push_subscriptions → personal access tokens → row `users`. Semua dalam satu transaksi DB; file dihapus setelah transaksi sukses (best-effort, kegagalan file tidak membatalkan).
- Frontend: modal konfirmasi pola `confirmLogoutOpen` yang sudah ada; input wajib persis sama dengan email user (tombol nonaktif sampai cocok); teks jelas "Permanen, tidak bisa dibatalkan"; sukses → redirect ke halaman login + toast.

- [ ] **Step 1: Tulis test yang gagal** (`DeleteAccountTest.php`)

```php
public function test_delete_account_removes_user_and_all_data(): void   // user + jurnal + lampiran file nyata + tugas + tag → 200; assert users kosong, jurnal/tasks/tags 0, file lampiran hilang dari disk, GET /auth/me berikutnya 401 (token ter-revoke)
public function test_delete_account_works_for_google_only_user(): void  // user password=null → 200
public function test_delete_account_rejects_wrong_email(): void         // email beda → 422, user masih ada
public function test_delete_account_requires_auth(): void              // tanpa sesi → 401
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `cd backend && php artisan test --filter=DeleteAccountTest` — Expected: FAIL (route 404).

- [ ] **Step 3: Implement `AuthController::deleteAccount(Request $request): JsonResponse`**

Validasi `email` required + `Rule::in([$user->email])` (atau manual compare → 422). Transaksi + urutan penghapusan di Interfaces. Route: `Route::delete('/auth/account', [AuthController::class, 'deleteAccount'])->middleware('throttle:3,1');`

- [ ] **Step 4: Jalankan test, pastikan lulus**

Run: `cd backend && php artisan test` — Expected: 136/136 (132+4), 0 gagal.

- [ ] **Step 5: Frontend `deleteAccount()` + modal di `ProfilePage.jsx`**

- [ ] **Step 6: Verifikasi** — lint + build 0 error; uji browser dengan akun uji BARU (register akun `qa-hapus-<random>@example.com` → buat 1 jurnal → hapus akun → assert login 401). **Jangan pakai akun asli user.**

- [ ] **Step 7: Commit**

```bash
git add backend/tests/Feature/DeleteAccountTest.php backend/app/Http/Controllers/Api/AuthController.php backend/routes/api.php frontend/src/services/api.js frontend/src/features/profile/ProfilePage.jsx
git commit -m "feat: hapus akun permanen dengan konfirmasi ketik email"
```

---

### Task 4: Dark mode via CSS variable

**Files:**
- Modify: `frontend/tailwind.config.js` (semua nilai `colors.light-*` dan warna hardcoded lain → `rgb(var(--...) / <alpha-value>)`)
- Modify: `frontend/src/index.css` (`:root` = palet terang sekarang dalam format channel `R G B`; blok `.dark` = palet gelap; `body` pakai var; `color-scheme: light dark` saat `.dark`)
- Modify: `frontend/index.html` (inline script kecil anti-FOUC: baca `localStorage.theme` + `prefers-color-scheme`, set `classList` di `<html>` sebelum paint)
- Modify: `frontend/src/features/profile/ProfilePage.jsx` (toggle tema: Terang/Gelap/Ikut sistem — 3 opsi via select atau tombol, simpan `localStorage.theme`)
- Grep: cari `#[0-9a-fA-F]{3,6}` dan `bg-\[#` / `text-\[#` di `frontend/src/**` — konversi yang menimpa warna permukaan/teks ke var; warna semantik status (urgent/success/soon) boleh dipertahankan dulu bila kontrasnya masih aman di gelap (catat di commit).

**Interfaces:**
- Produksi: kelas `light-*` tetap dipakai komponen apa adanya; `.dark` di `<html>` mengubah seluruh palet. Palet gelap: surface `#101413`, on-surface `#E1E3E0`, container satu tingkat lebih gelap dari terang (turunkan lightness ~30%), outline menyesuaikan — nilai exact ditentukan saat implementasi dengan mencocokkan rasio kontras ≥ 4.5:1 untuk teks utama.
- Toggle: `localStorage.theme ∈ {light, dark, system}`; `system` mengikuti `matchMedia('(prefers-color-scheme: dark)')` (listener `change` juga dipasang).

- [ ] **Step 1: Konversi `tailwind.config.js` + `:root` di `index.css`**

Semua `light-*` (dan `urgent/soon/success` container bila dipakai di permukaan) → `rgb(var(--light-...) / <alpha-value>)`, `:root` mengisi channel dari hex sekarang. `body { background-color: rgb(var(--light-surface)); color: rgb(var(--light-on-surface)); }`.

- [ ] **Step 2: Blok `.dark` + anti-FOUC script + toggle**

- [ ] **Step 3: Grep sisa hex hardcoded** di `src/`, konversi yang termasuk permukaan/teks.

- [ ] **Step 4: Verifikasi** — `npm run lint && npm run build` 0 error; browser: toggle gelap → semua halaman (dashboard, kalender, jurnal, tugas, profil, modal) terbaca, alpha `/60` masih transparan, reload tetap gelap (localStorage), mode sistem bekerja. Screenshot terang vs gelap.

- [ ] **Step 5: Commit**

```bash
git add frontend/tailwind.config.js frontend/src/index.css frontend/index.html frontend/src/features/profile/ProfilePage.jsx
git commit -m "feat: dark mode dengan palet CSS variable dan toggle di profil"
```

---

### Task 5: Streak + heatmap 365 hari

**Files:**
- Modify: `backend/app/Http/Controllers/Api/DashboardController.php` (method private `getStreakAndHeatmap(User $user): array`)
- Create: `backend/tests/Feature/DashboardStreakTest.php`
- Create: `frontend/src/features/dashboard/components/StreakHeatmap.jsx`
- Modify: `frontend/src/features/dashboard/DashboardPage.jsx` (render di bawah "Ringkasan Aktivitas")

**Interfaces:**
- Consumes: kolom `journals.activity_date` (date, WIB).
- Produces (ditambahkan ke `data` respons `/dashboard`):
  - `streak: {current: int, best: int}` — `current` = hari beruntun berakhir hari ini atau kemarin (jika jurnal hari ini belum ada tapi kemarin ada, `current` tetap dihitung sampai hari ini lewat — implementer: jika tidak ada jurnal hari ini dan tidak ada kemarin → 0); `best` = rekor sepanjang waktu.
  - `heatmap: [{date: 'YYYY-MM-DD', count: int}]` — tepat 365 entri, urut naik, hari tanpa jurnal `count: 0`.
- Frontend `StreakHeatmap({ streak, heatmap })`: badge "🔥 N hari berturut-turut" (+ rekor), grid 53 kolom × 7 baris (kolom = minggu), cell kosong/hijau bertingkat, `title` tooltip `YYYY-MM-DD: n jurnal`; responsif (overflow-x pada layar kecil).

- [ ] **Step 1: Tulis test yang gagal** (`DashboardStreakTest.php`)

```php
public function test_dashboard_returns_streak_current_and_best(): void   // jurnal 3 hari terakhir beruntun + rekor lama 5 hari → current=3, best=5
public function test_dashboard_streak_breaks_after_gap(): void           // jurnal kemarin lusa + hari ini (selang 1 hari kosong) → current=1
public function test_dashboard_heatmap_has_365_ordered_days(): void      // panjang=365, urut naik, hari terakhir = hari ini (WIB), count jurnal hari ini benar
public function test_dashboard_heatmap_respects_wib_midnight(): void     // Carbon::setTestNow 00:15 WIB; jurnal 'kemarin' tidak masuk hitungan hari ini
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `cd backend && php artisan test --filter=DashboardStreakTest` — Expected: FAIL (key `streak` tidak ada).

- [ ] **Step 3: Implement `getStreakAndHeatmap`**

Satu query `SELECT activity_date, COUNT(*) FROM journals WHERE user_id=? AND activity_date >= today-364 GROUP BY activity_date` → map; `best` dihitung dari rentang penuh (query agregat kedua bila perlu, atau scan rentang aktif — pilihan implementer, data kecil). Sisipkan ke `data` di `index()`.

- [ ] **Step 4: Jalankan test, pastikan lulus**

Run: `cd backend && php artisan test` — Expected: 140/140 (136+4), 0 gagal.

- [ ] **Step 5: Komponen `StreakHeatmap.jsx` + render di `DashboardPage`**

Ambil `streak`/`heatmap` dari respons dashboard yang sudah di-fetch (jangan request baru).

- [ ] **Step 6: Verifikasi** — lint + build 0 error; browser: dashboard menampilkan badge + grid, tooltip benar; screenshot.

- [ ] **Step 7: Commit**

```bash
git add backend/app/Http/Controllers/Api/DashboardController.php backend/tests/Feature/DashboardStreakTest.php frontend/src/features/dashboard/components/StreakHeatmap.jsx frontend/src/features/dashboard/DashboardPage.jsx
git commit -m "feat: streak dan heatmap 365 hari di dashboard"
```

---

## Catatan akhir

- Task 2, 3, 5 menyentuh `ProfilePage.jsx`/`DashboardPage.jsx` berurutan — kerjakan sesuai urutan nomor agar merge mulus.
- Setelah kelima task: lakukan review menyeluruh (skill `superpowers:requesting-code-review`), perbarui `AGENTS.md` + `SCHEMA_API.md` **hanya bila user memerintah**, lalu tunggu perintah push/deploy.
