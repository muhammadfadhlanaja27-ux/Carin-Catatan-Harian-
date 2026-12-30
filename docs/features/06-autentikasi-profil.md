# 06-autentikasi-profil.md — Autentikasi Google & Profil

Dokumen ini mendefinisikan modul pendukung **Autentikasi Google** dan **Profil** pada aplikasi PWA **Carin**. Acuan global, *design system*, zona waktu (`Asia/Jakarta` / WIB), serta skema data merujuk pada `AGENTS.md` dan `SCHEMA_API.md` (`db_carin`).

---

## 1. Tujuan Fitur
Menyediakan satu pintu masuk aplikasi melalui **Login Google** yang sekaligus mengotorisasi akses Google Calendar dalam satu alur OAuth 2.0, serta halaman **Profil** untuk melihat informasi akun, status koneksi Calendar, dan logout. Modul ini bukan fitur bisnis baru dan tidak menambah modul di luar kebutuhan autentikasi/profil.

---

## 2. Alur Login Google + Google Calendar
1. Frontend memanggil `GET /api/v1/auth/me`.
2. Jika belum login (`401`), tampilkan **LoginPage**.
3. Klik **“Masuk dengan Google”** → `GET /api/v1/auth/google/redirect` (middleware `web`; session login disiapkan untuk callback).
4. Backend membuat `state` acak, menyimpannya single-use di cache 10 menit (`google_oauth_state:{state}`), lalu membuat URL OAuth dengan scope `openid`, `email`, `profile`, dan `https://www.googleapis.com/auth/calendar.events`, `access_type=offline`, serta `prompt=consent`. Frontend hanya mengarahkan browser jika URL bertipe `https` dan host `accounts.google.com`; URL lain ditolak.
5. Google mengarahkan kembali ke `GET /api/v1/auth/google/callback`.
6. Backend memvalidasi `state` dengan `Cache::pull('google_oauth_state:{state}')` (single-use), menukar `code`, mengambil profil Google, membuat/memperbarui user, menyimpan token Google Calendar milik user, lalu login session.
7. Redirect sukses ke `{FRONTEND_URL}/#profil?login=success`; gagal ke `{FRONTEND_URL}/#login?error={message}`.
8. Google Calendar langsung berstatus terhubung; tidak ada tombol “Hubungkan Google Calendar” terpisah.

---

## 3. Komponen & Tampilan UI
Mengikuti *design system* **Carin** (`#F7F6F2` canvas, `#FFFFFF`/`#EEF2EB` card, `#E6E4DD` border, `#1A2421`/`#222624` aksen utama):

1. **LoginPage**
   - Kartu terpusat, mobile-first, maksimal `420px`.
   - Brand Carin, copywriting Indonesia, tombol **“Masuk dengan Google”** dengan ikon Google.
   - Penjelasan bahwa login sekaligus mengaktifkan sinkronisasi Google Calendar.
   - Menampilkan pesan error OAuth dari query/hash.
2. **Navbar Profil**
   - Item **Profil** ditambahkan ke navigasi desktop dan mobile (total 4 item).
   - Indikator aktif bergeser mulus mengikuti item aktif; posisi/lebar diukur dinamis, bukan hardcoded.
   - Pada `prefers-reduced-motion`, indikator tidak dianimasikan dan active state tetap jelas.
   - Avatar user di sidebar/header dapat diklik menuju Profil.
3. **ProfilePage**
   - Header “Profil & Pengaturan”.
   - **Kartu identitas:** avatar Google, nama, email, badge akun Google.
   - **Kartu Google Calendar:** status “Terhubung otomatis”, email, `calendar_id`, tombol **“Sinkronkan Semua Tugas”**, dan **“Hubungkan Ulang”** bila token tidak valid.
   - **Kartu Notifikasi & Pengingat:** status izin Web Push + tombol aktifkan/nonaktifkan, toggle pengingat jurnal dengan input jam (default `17:00` WIB), toggle pengingat deadline H-1 &2 jam, serta tombol **“Uji Coba Notifikasi”** (lihat `07-notifikasi-pengingat.md`).
   - **Kartu akun:** tombol **Logout** dengan konfirmasi modal Motion.
   - Logout mengakhiri session; token Google Calendar tetap tersimpan.

---

## 4. Aturan Logika & Keamanan
1. Login lewat **Google** atau **email+password** (pelengkap, diset user sendiri dari Profil); tanpa session valid, aplikasi menampilkan LoginPage. Pendaftaran mandiri via form Daftar di LoginPage (`POST /auth/register`, publik, rate-limit 5/menit per IP, tanpa verifikasi email — `email_verified_at` null). Akun menyatu di tabel `users` — login Google dengan email sama mengikat `google_id` ke akun yang sudah terdaftar.
2. Semua endpoint `/api/v1` dilindungi `auth:sanctum`, kecuali `auth/google/redirect`, `auth/google/callback`, `auth/login`, dan `auth/register`.
3. Setiap query `tasks`, `journals`, `tags`, `google_tokens` wajib dibatasi `user_id` pengguna aktif.
4. Resource milik user lain diperlakukan sebagai `404`.
5. Validasi relasi (`task_id`, `tags[]`, lampiran) memastikan relasi milik user yang sama.
6. Data lama tanpa `user_id` diklaim otomatis oleh akun Google pertama yang berhasil login dalam satu transaksi.
7. Session memakai Sanctum SPA (`statefulApi`), `credentials: 'include'`, dan CSRF cookie sebelum request non-GET.
8. Zona waktu `Asia/Jakarta` dan pagination default `10` tidak berubah.

---

## 5. Endpoint API Terkait
- `GET /api/v1/auth/google/redirect` *(publik)*
- `GET /api/v1/auth/google/callback` *(publik)*
- `POST /api/v1/auth/login` *(publik, rate-limit 5 gagal/menit per email+IP)*
- `POST /api/v1/auth/register` *(publik, rate-limit 5 request/menit per IP, auto-login)*
- `POST /api/v1/auth/password` *(buat/ubah password, `current_password` bila sudah ada, throttle 6/menit)*
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/logout`
- `GET /api/v1/google/status`
- `POST /api/v1/google/disconnect`
- `POST /api/v1/google/sync-all`
- `GET /api/v1/push/public-key`
- `POST /api/v1/push/subscribe`
- `POST /api/v1/push/unsubscribe`
- `POST /api/v1/push/test`
- `GET /api/v1/notification-preferences`
- `PUT /api/v1/notification-preferences`

---

## 6. Kriteria Selesai (Acceptance Criteria)
- Pengguna hanya dapat masuk melalui Google atau email+password; tanpa session valid, aplikasi menampilkan LoginPage.
- Form password di LoginPage memakai endpoint `POST /api/v1/auth/login`; kegagalan menampilkan pesan generik tanpa membocorkan keberadaan akun, dan percobaan ke-6 dalam semenit menampilkan `429`.
- Kartu Password di Profil menampilkan status `password_set`, form buat/ubah password (minta password lama bila sudah diset), toast sukses, dan error dalam card (`role="alert"`).
- Form Daftar membuat akun baru lalu langsung masuk (session); email duplikat menampilkan `422` tanpa akun kedua; percobaan ke-6 per menit menampilkan `429`.
- Login Google berhasil sekaligus menyimpan token Google Calendar dan menampilkan status terhubung tanpa aksi tambahan.
- Profil menampilkan foto, nama, email, status Google Calendar, dan tombol Logout.
- Navbar memiliki item Profil dengan indikator bergeser mulus di desktop dan mobile serta fallback reduced motion.
- Data antar akun terisolasi; user lain tidak dapat mengakses resource milik user lain.
- Pengguna dapat mengaktifkan Web Push, mengatur jam/pengingat, dan mengirim notifikasi uji dari Profil; di IP LAN non-HTTPS ditampilkan pesan yang jelas tanpa crash.
- Logout mengakhiri session dan mengembalikan pengguna ke LoginPage.

---

## 7. Konfigurasi Google Cloud Console
1. Produksi: tambahkan **Authorized redirect URI** `https://carin.hleven.my.id/api/v1/auth/google/callback` pada OAuth 2.0 Client ID dan authorized domain `hleven.my.id`.
2. Aktifkan scope `openid`, `email`, `profile`, dan `https://www.googleapis.com/auth/calendar.events` pada OAuth consent screen.
3. Isi `backend/.env` produksi:
   ```env
   APP_URL=https://carin.hleven.my.id
   FRONTEND_URL=https://carin.hleven.my.id
   GOOGLE_REDIRECT_URI=https://carin.hleven.my.id/api/v1/auth/google/callback
   SANCTUM_STATEFUL_DOMAINS=carin.hleven.my.id
   SESSION_DOMAIN=carin.hleven.my.id
   SESSION_SECURE_COOKIE=true
   ```
4. Jalankan `php artisan config:clear` dan `php artisan route:clear` setelah mengubah `.env`, lalu build ulang frontend.
5. Produksi HTTPS: set `TRUSTED_PROXIES` sesuai reverse proxy (mis. `127.0.0.1,::1`; `*` hanya bila tidak diketahui); `AppServiceProvider` memaksa `URL::forceScheme('https')`. Pastikan `SESSION_DOMAIN=carin.hleven.my.id`, `SESSION_SECURE_COOKIE=true`, dan `SESSION_SAME_SITE=lax` agar session login tetap konsisten setelah callback Google. `state` OAuth sendiri disimpan di cache, bukan session.
6. Dev lokal: gunakan `GOOGLE_REDIRECT_URI=http://localhost:8000/api/v1/auth/google/callback`, `FRONTEND_URL=http://localhost:5173`, `SESSION_DOMAIN=null`, dan `SESSION_SECURE_COOKIE=false`; daftarkan redirect URI lokal di Google Console.
7. Akses IP LAN: sesuaikan `FRONTEND_URL`, `APP_URL`, dan `GOOGLE_REDIRECT_URI` ke alamat LAN, daftarkan redirect URI-nya, lalu jalankan backend dengan `--host=0.0.0.0`. Host `FRONTEND_URL` otomatis ditambahkan ke `SANCTUM_STATEFUL_DOMAINS`.

---

## 8. Log Perubahan
- **2026-12-03:** Pembuatan modul Autentikasi Google & Profil (login OAuth 2.0 satu alur dengan Google Calendar, isolasi data per `user_id`, halaman Login/Profil, navbar Profil, dan logout).
- **2026-12-04:** Penambahan Kartu Notifikasi & Pengingat pada Profil (izin Web Push, jam pengingat jurnal, toggle deadline H-1/2 jam, uji notifikasi) beserta endpoint `push/*` dan `notification-preferences`. Desain mengikuti palet hangat DESIGN; isolasi `user_id` dan WIB tidak berubah.
- **2026-12-07:** Konfigurasi produksi `https://carin.hleven.my.id`: callback OAuth, Sanctum stateful domain, cookie HTTPS, dan CORS credentials; panduan dev lokal/IP LAN tetap tersedia.
- **2026-12-07:** Redirect OAuth memakai middleware `web` agar session `state` tetap dibuat tanpa `Origin`/`Referer`; frontend memvalidasi URL hanya ke host `accounts.google.com` sebelum navigasi.
- **2026-12-07:** Konsistensi session produksi: `TRUSTED_PROXIES`, `URL::forceScheme('https')`, cookie `Secure`/`SameSite=lax`, dan test round-trip cookie `state` OAuth.
- **2026-12-07:** `state` OAuth dipindah ke cache single-use 10 menit agar callback tetap valid saat cookie session cross-site hilang; login session tetap disiapkan lewat middleware `web`.
- **2026-12-30:** Login email+password pelengkap Google (opsi: user set password sendiri dari Profil): `POST /api/v1/auth/login` publik dengan rate-limit 5 gagal/menit per email+IP dan pesan generik, `POST /api/v1/auth/password` (hash bcrypt, `current_password` saat sudah diset), field `password_set` pada `GET /auth/me`, form login di LoginPage, dan kartu Password di Profil. Identitas menyatu di tabel `users` (email = akun Google sama), tanpa perubahan skema tabel/pagination/WIB.
- **2026-12-30:** Register publik: `POST /api/v1/auth/register` (rate-limit 5 request/menit per IP, email duplikat 422 `Email sudah terdaftar.`, auto-login) + form Daftar di LoginPage (toggle Masuk ↔ Daftar). Tanpa verifikasi email; merge Google (match email) tidak berubah; skema/pagination/WIB tidak berubah.
