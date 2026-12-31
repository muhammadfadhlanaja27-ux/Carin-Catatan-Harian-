# Design: Perbaikan Riwayat/Pencarian + 5 Fitur Baru Carin

Tanggal: 2026-12-31
Status: DRAFT — menunggu approval user.

## Intent

Menambal dua temuan QA (riwayat jurnal tak terjangkau, pencarian hanya klien) dan menambah lima fitur: ekspor data penuh, hapus akun, dark mode, streak/heatmap.

## Goals

- Jurnal & tugas lama terjangkau lewat infinite scroll (endpoint `page/per_page` sudah ada).
- Pencarian jalan di server (`q`), bukan filter klien atas 10 item.
- User bisa mengunduh seluruh datanya (ZIP) dan menghapus akunnya sendiri.
- Dark mode tanpa menyentuh komponen (refactor ke CSS variable).
- Streak + heatmap 365 hari di dashboard.

## Non-goals

- Verifikasi email / lupa password (belum disetujui).
- Kolaborasi multi-user, admin panel.
- Re-import ekspor (ekspor = backup, bukan migrasi).
- Perubahan desain visual selain palet gelap.

## Constraints

- Backend Laravel (routes di `backend/routes/api.php`, prefix `v1`, auth `auth:sanctum`).
- Frontend React+Vite+Tailwind; token warna = utilitas `light-*` hardcoded hex di `tailwind.config.js` (tanpa CSS var saat ini).
- Register mode A (publik polos) dipertahankan; hapus akun tidak butuh verifikasi email.
- Test: PHPUnit suite 129 saat ini; frontend `npm run lint` + `npm run build` harus 0.
- Jangan commit artefak `backend/public/*`.
- Zona WIB; commit conventional bahasa Indonesia.

## Approaches (keputusan & alternatif)

### 1. Infinite scroll jurnal + tugas
- **Koreksi fakta (2026-12-31, verifikasi browser):** pagination server-side (Sebelumnya/Berikutnya, `page/per_page`) DAN pencarian server-side (`search=` ke API) SUDAH berfungsi di ke-4 list view. Item asli "riwayat tak terjangkau" dan "pencarian hanya klien" dari laporan QA saya keliru — tidak perlu dikerjakan.
- **Dipilih (permintaan user tetap: infinite scroll):** IntersectionObserver pada sentinel di ugu list → saat mendekati bawah, fetch `page+1` dan **append** item (guard: jangan fetch ganda saat loading). Sentinel berhenti + teks "Semua data sudah tampil" saat `meta.current_page >= last_page`. Navigasi prev/next diganti; "Menampilkan X–Y dari Z" + pemilih per-hal tetap ada. Berlaku untuk: `DashboardListSection`, `JournalHistoryPage`, `TaskListView`. `TagManagerModal` tetap pakai Pagination (di luar scope).
- Alternatif ditolak: tombol "Muat lebih" (extra click); pertahankan pagination + tambah scroll (dua kontrol nav bertumpuk).

### 3. Ekspor data penuh
- **Dipilih (default, belum dikonfirmasi user):** `GET /export` (auth, throttle ringan) → response `application/zip` berisi:
  - `data.json` — profil (tanpa hash password/token), jurnal (+ metadata), lampiran (path+nama), tugas, subtask, aktivitas tugas, tag, preferensi notifikasi.
  - `lampiran/<id>_<namafile>` — file lampiran jurnal & tugas.
  - Sinkron, tanpa queue (volume data pribadi kecil).
- Alternatif ditolak: JSON tanpa lampiran (backup tidak lengkap); ekspor CSV per-tabel (sulit rekonstruksi relasi).

### 4. Hapus akun
- **Dipilih (default, belum dikonfirmasi user):** hard delete. `DELETE /auth/account` (auth, throttle) dengan body `{email}`; cocokkan email user → hapus permanen semua data miliknya: jurnal, lampiran (file di disk), tugas, subtask, aktivitas, tag, preferensi notifikasi, push subscriptions, personal access tokens (sesi), token Calendar. Lalu `POST /logout` efektif (token sudah terhapus) → frontend redirect ke login dengan pesan "Akun dihapus".
  - Konfirmasi UI: dialog modal, wajib ketik email persis, tombol merah "Hapus permanen".
  - Untuk akun tanpa password (Google-only): tetap cukup ketik email.
- Alternatif ditolak: soft delete 30 hari (butuh scheduler + state `deleted_at` di semua tabel — kompleksitas besar untuk app pribadi); konfirmasi password (akun Google-only tidak punya password).
- **Implikasi:** tindakan ini tidak bisa dibatalkan; UI harus jelas menyebut "permanen".

### 5. Dark mode
- **Dipilih:** refactor ke CSS variable.
  1. Semua nilai `light-*` di `tailwind.config.js` → `hsl(var(--light-surface))` / format `var()` (pakai `rgb(...)` atau `hsl` — implementer pilih `rgb` r/g/b channels agar mudah di-override).
  2. `:root` di `index.css` mendefinisikan `--light-*: ...` (palet sekarang).
  3. Blok `.dark` meng-override ke palet gelap (M3 baseline dark untuk scheme hijau-netral yang sama; turunkan surface ke #101413-ish, naikkan on-surface ke terang, kontainer satu tingkat lebih gelap).
  4. `body { background/color }` pakai var. Warna hardcoded lain di komponen (mis. `bg-[#F7F6F2]`, inline style chart) dicari via grep ikut dikonversi.
  5. Toggle: state `dark` di localStorage + terapkan class `dark` di `<html>`; awal baca `prefers-color-scheme`; kontrol toggle di halaman Profil.
  6. `color-scheme: light dark` agar native controls (scrollbar, date picker) ikut.
- Alternatif ditolak: strategi `dark:` class Tailwind di ratusan lokasi JSX (diff masif, rapuh terhadap lupa tambah saat fitur baru).

### 6. Streak + heatmap
- **Dipilih:** perluas respons `GET /dashboard`:
  - `streak: {current: int, best: int}` — hari beruntun jurnal terisi sampai hari ini (WIB), `best` = rekor sepanjang waktu.
  - `heatmap: [{date: 'YYYY-MM-DD', count: n}]` — 365 hari terakhir (tanggal tanpa jurnal ikut dengan `count: 0`).
  - Hitung di backend dari tanggal jurnal user (query `SELECT date, COUNT(*)` group by).
- Frontend: badge streak ("🔥 N hari berturut-turut") + grid heatmap 53×7 di dashboard, tooltip sederhana (tanggal + jumlah).
- Alternatif ditolak: endpoint terpisah (dashboard sudah jadi sumber rekap); hitung di frontend (data terpaginasi, tidak lengkap).

## Urutan eksekusi (disetujui user 2026-12-31)

1. Infinite scroll jurnal+tugas (pencarian server-side TIDAK perlu — sudah ada, diverifikasi).
2. Ekspor data penuh.
3. Hapus akun.
4. Dark mode.
5. Streak/heatmap.

## Status approval

- Pendekatan disetujui user ("setuju", 2026-12-31) — termasuk default: hard delete + ketik email, ZIP + lampiran, urutan di atas.
- Koreksi fakta: item "pencarian server-side" sudah ada di kode; diganti jadi "infinite scroll sebagai pengganti navigasi pagination".
