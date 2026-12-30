# Carin: Sesi Awet + Remember-Me Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** User Carin tetap login berhari-hari tanpa harus login Google berulang.

**Architecture:** Kedua lapis sudah ada sebagian di kode (`login($user, true)` = recaller aktif; `logout()` bersih; Google refresh token tersimpan). Rencana ini: buktikan lewat tes mana lapis yang bocor, perbaiki buktinya, naikkan masa sesi. Bukan menambah fitur baru.

**Tech Stack:** Laravel SessionGuard + config/session.php, PHPUnit Feature test (SQLite in-memory), tanpa dependency baru.

**Spec:** Keluhan user (chat 2026-12-14): "muak harus login Google terus, sesinya abis".

## Global Constraints
- JANGAN commit/push (aturan project).
- JANGAN edit `.env` (berisi kredensial). Kalau `.env` punya `SESSION_LIFETIME`, itu baris milik user — sampaikan, dia yang ubah.
- JANGAN membaca nilai token/kredensial apa pun dari database. Tes hanya lewat perilaku login, bukan baca kolom.
- Deploy server = stage terpisah, tunggu "ya"; Overwrite ON hanya untuk file pengganti yang di-approve.
- `php artisan test` (103 lama + tes baru) wajib lulus sebelum stage deploy diusulkan.
- Tanpa perubahan frontend: login Google satu klik sudah benar; tak perlu checkbox "Ingat saya" (recaller dikirim otomatis tiap login).

## Review Focus
1. **Sesi matang tapi recaller gagal pulih** → Task 1 menguji: `login($user, true)` benar-benar menyimpan `remember_token` di DB dan menaruh cookie recaller. Kalau tes gagal di kolom = akar ketemu.
2. **Kolom `remember_token` tidak ada di skema test** (grep migration = 0 kemungkinan skema test beda dari prod) → migration baru dengan guard `Schema::hasColumn` (no-op kalau sudah ada; prod tidak wajib di-migrate).
3. **`.env` menimpa `SESSION_LIFETIME`** → Task 3 menyampaikan satu baris untuk dicek user; config default tetap dinaikkan agar yang tak punya baris ikut awet.
4. **Regresi logout** → jalankan tes logout yang ada; `/me` wajib 401 setelah logout (recaller ikut terhapus oleh `SessionGuard::logout`).
5. **Penyebang non-kode** (browser/PWA beda, clear data otomatis, device beda) → Task 3: cek `laravel.log` + laporan user. Kalau log bersih dan tes lulus, sisa penyebab ada di sisi device — bukan kode.

---

### Task 1: Tes remember-me (harus RED dulu)

**Files:**
- Create: `backend/tests/Feature/RememberMeTest.php`
- Create: `backend/database/migrations/2026_12_14_000000_add_remember_token_to_users_table.php` (hanya kalau Step 2 gagal)

**Interfaces:**
- Consumes: `User` factory (sudah ada), guard `web`, cookie queue Laravel.
- Produces: bukti tertulis apakah recaller tersimpan; migration `add_remember_token` untuk skema test.

- [ ] **Step 1: Tulis tes gagal** (`RememberMeTest`):

```php
public function test_login_dengan_remember_menyimpan_token_dan_cookie(): void
{
    $user = User::factory()->create();
    Auth::guard('web')->login($user, true);

    $user->refresh();
    $this->assertNotEmpty($user->getRememberToken(), 'remember_token harus tersimpan di DB');

    $names = array_map(fn ($c) => $c->getName(), app('cookie')->getQueuedCookies());
    $this->assertTrue(
        (bool) array_filter($names, fn ($n) => str_contains($n, 'remember_web_')),
        'cookie recaller harus diqueue'
    );
}
```

- [ ] **Step 2: Jalankan** `php artisan test --filter=RememberMe`
  - EXPECT: **FAIL** "no such column: remember_token" → akar #2 terbukti → lanjut Step 3.
  - Kalau ternyata PASS → kolom sudah ada, catat temuan, lompati Step 3-4 (Task 1 tetap berguna sebagai jaring pengaman).

- [ ] **Step 3: Migration guard** — buat migration:

```php
if (! Schema::hasColumn('users', 'remember_token')) {
    Schema::table('users', fn (Blueprint $t) => $t->string('remember_token', 100)->nullable());
}
```

- [ ] **Step 4:** `php artisan test --filter=RememberMe` → PASS.

- [ ] **Step 5: Suite penuh** `php artisan test` → 103 + 1 lulus (TANPA commit).

### Task 2: Sesi 7 hari

**Files:**
- Modify: `backend/config/session.php:35` — `'lifetime' => (int) env('SESSION_LIFETIME', 120)` → default `10080` (7 hari).

- [ ] **Step 1:** Ubah satu angka default.
- [ ] **Step 2:** `php artisan config:show session.lifetime` → `10080`. (`expire_on_close=false` sudah benar — tak disentuh.)
- [ ] Tanpa tes (konstanta config, trivial).

### Task 3: Diagnosis live (sebelum deploy)

- [ ] **Step 1:** Cek `backend/storage/logs/laravel.log` via panel File Manager (download) — cari `QueryException`, error `/api/v1/me`, atau kegagalan login 24-48 jam terakhir.
- [ ] **Step 2:** Sampaikan ke user: cek baris `SESSION_LIFETIME` di `.env` (kalau ada, set `10080`; kalau tak ada, perubahan Task 2 sudah cukup).
- [ ] **Step 3:** Kalau log menunjukkan error lain → tambah task perbaikan sesuai temuan sebelum deploy (jangan tebak).

### Task 4: Deploy (stage terpisah, tunggu "ya")

- [ ] **Step 1:** Upload `backend/config/session.php` (Overwrite ON,1 file pengganti). Migration TIDAK di-upload kecuali Task 1 membuktikan kolom prod juga hilang → kalau iya, stage DB terpisah (`php artisan migrate --force` via panel terminal) diusulkan sendiri.
- [ ] **Step 2:** Verifikasi live: `/` `/privacy` `/terms` 200, `/api/v1/dashboard` 401, hash file cocok.
- [ ] **Step 3:** Uji manusia: user login sekali dari HP → tutup browser total → buka lagi keesokan hari → lapor masih login atau tidak. Hasil ini penentu apakah akar benar-benar tertangani.

---

## Self-review
- Spec (login tak berulang): Task 1 (bukti recaller jalan), Task 2 (sesi awet), Task 3 (penyebab non-kode), Task 4 (bukti live) — semua terpetakan.
- Langkah tak ambigu: tiap langkah punya perintah + hasil yang diharapkan.
- Konsistensi: `Auth::guard('web')`, nama kolom `remember_token`, jalur tes konsisten dengan kode yang ada.
- Proporsi: kode > tes? Tidak — rencana ~1 migration guard + 1 angka config.
