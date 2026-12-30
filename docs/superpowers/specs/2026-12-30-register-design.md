# Desain: Register Publik (email+password)

Tanggal: 2026-12-30
Status: DISETUJUI user ("setju") — pendekatan A (register publik polos, tanpa verifikasi email).

## Intent & Why

Melengkapi login email+password dengan jalur pendaftaran mandiri: orang baru bisa
membuat akun Carin tanpa campur tangan Google. App personal yang di-deploy publik;
audiens dianggap terpercaya (keputusan user memilih A).

## Goals

- `POST /api/v1/auth/register` publik: buat akun + auto-login dalam satu request.
- Akun hasil register menyatu dengan Google: `GoogleOAuthService` sudah match
  `google_id` → lalu `email`, jadi login Google dengan email sama mengikat
  `google_id` ke akun yang sama (password tetap berlaku).
- Form register di LoginPage (toggle Masuk ↔ Daftar).

## Non-goals / Anti-goals

- Tanpa verifikasi email (`email_verified_at` tetap null) — konsekuensi sadar pendekatan A.
- Tanpa lupa-password/reset via email, tanpa admin approval, tanpa email whitelist.
- Tidak mengubah alur Google, `/auth/login`, `/auth/password`, atau skema tabel.

## Constraints

- Rate-limit 5 request/menit per IP → `429`.
- Password di-hash bcrypt; tidak pernah balas plaintext/hash di response.
- Pesan error register boleh menyebut "Email sudah terdaftar" (422) — register
  memang mengungkap keberadaan; kebocoran timing/tambahan tidak ditambah.
- Zona WIB, pagination 10, identitas `user_id` tidak berubah.
- Push/deploy HANYA kalau user memerintah di pesan itu.

## Approaches (yang dipertimbangkan)

- **A (dipilih): register publik polos** — cepat, tanpa infra email; bahaya
  pre-registration (penyerang daftarkan email korban lebih dulu) diterima user.
- **B: register + kode verifikasi email** — menutup pre-registration, butuh
  mailer hosting (belum tentu jalan).
- **C: register kode undangan** — tanpa mailer, tapi audiens manual.

## Kontrak API (keputusan implementasi)

- Route: `POST /api/v1/auth/register` — publik (di luar `auth:sanctum`), `middleware('web')`
  (wajib, sama seperti `/auth/login` — session store), `throttle` custom 5/menit per IP
  (RateLimiter, pola `/auth/login`).
- Body: `name` (required|string|max:100), `email` (required|email|unique:users,email),
  `password` (required|string|min:8|confirmed).
- Sukses `200`: `success`, `message`, `data.user` (`id`, `name`, `email`,
  `avatar_url`, `password_set: true`); session dibuat via
  `Auth::guard('web')->login($user, true)` + `regenerate()`.
- Gagal: `422` validasi (termasuk email duplikat — pesan "Email sudah terdaftar."),
  `429` rate-limit.

## Frontend

- `LoginPage` toggle lokal: "Belum punya akun? Daftar" ↔ "Sudah punya akun? Masuk".
- Mode daftar: input Nama, Email, Password, Ulangi Password → `register()` di `api.js`
  → sukses `window.location.reload()`.
- Error server tampil di card (pola `error` yang sudah ada).

## Test (TDD, satu file `RegisterTest.php`)

1. Register sukses: user tercipta (password != plaintext, `google_id` null),
   `password_set` true, session terautentikasi.
2. Email duplikat → 422 + user baru tidak tercipta.
3. Password <8 → 422.
4. Percobaan ke-6 dalam semenit → 429.
5. Field wajib kosong → 422 (name/email/password).

## Docs

- `SCHEMA_API.md`: changelog `v1.19` + endpoint di section auth.
- `docs/features/06-autentikasi-profil.md`: alur register + endpoint + changelog tanggal.
- `AGENTS.md`: satu baris changelog — minta izin user terpisah saat eksekusi.
