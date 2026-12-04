# 06-autentikasi-profil.md — Autentikasi Google & Profil

Dokumen ini mendefinisikan modul pendukung **Autentikasi Google** dan **Profil** pada aplikasi PWA **Carin**. Acuan global, *design system*, zona waktu (`Asia/Jakarta` / WIB), serta skema data merujuk pada `AGENTS.md` dan `SCHEMA_API.md` (`db_carin`).

---

## 1. Tujuan Fitur
Menyediakan satu pintu masuk aplikasi melalui **Login Google** yang sekaligus mengotorisasi akses Google Calendar dalam satu alur OAuth 2.0, serta halaman **Profil** untuk melihat informasi akun, status koneksi Calendar, dan logout. Modul ini bukan fitur bisnis baru dan tidak menambah modul di luar kebutuhan autentikasi/profil.

---

## 2. Alur Login Google + Google Calendar
1. Frontend memanggil `GET /api/v1/auth/me`.
2. Jika belum login (`401`), tampilkan **LoginPage**.
3. Klik **“Masuk dengan Google”** → `GET /api/v1/auth/google/redirect`.
4. Backend membuat URL OAuth dengan scope `openid`, `email`, `profile`, dan `https://www.googleapis.com/auth/calendar.events`, `access_type=offline`, `prompt=consent`, serta `state` CSRF di session.
5. Google mengarahkan kembali ke `GET /api/v1/auth/google/callback`.
6. Backend memvalidasi `state`, menukar `code`, mengambil profil Google, membuat/memperbarui user, menyimpan token Google Calendar milik user, lalu login session.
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
1. Login Google adalah satu-satunya cara masuk; tidak ada halaman publik selain LoginPage dan endpoint OAuth.
2. Semua endpoint `/api/v1` dilindungi `auth:sanctum`, kecuali `auth/google/redirect` dan `auth/google/callback`.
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
- Pengguna hanya dapat masuk melalui Google; tanpa session valid, aplikasi menampilkan LoginPage.
- Login Google berhasil sekaligus menyimpan token Google Calendar dan menampilkan status terhubung tanpa aksi tambahan.
- Profil menampilkan foto, nama, email, status Google Calendar, dan tombol Logout.
- Navbar memiliki item Profil dengan indikator bergeser mulus di desktop dan mobile serta fallback reduced motion.
- Data antar akun terisolasi; user lain tidak dapat mengakses resource milik user lain.
- Pengguna dapat mengaktifkan Web Push, mengatur jam/pengingat, dan mengirim notifikasi uji dari Profil; di IP LAN non-HTTPS ditampilkan pesan yang jelas tanpa crash.
- Logout mengakhiri session dan mengembalikan pengguna ke LoginPage.

---

## 7. Konfigurasi Google Cloud Console
1. Tambahkan **Authorized redirect URI**: `http://localhost:8000/api/v1/auth/google/callback` pada OAuth 2.0 Client ID. Untuk production, sesuaikan dengan `APP_URL` dan `GOOGLE_REDIRECT_URI`.
2. Aktifkan scope `openid`, `email`, `profile`, dan `https://www.googleapis.com/auth/calendar.events` pada OAuth consent screen.
3. Isi `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, dan `FRONTEND_URL` di `backend/.env`.
4. Jalankan `php artisan config:clear` setelah mengubah `.env` bila sebelumnya pernah menjalankan `config:cache`.
5. Untuk akses via IP LAN: set `FRONTEND_URL=http://<IP-LAN>:5173`, `APP_URL=http://<IP-LAN>:8000`, dan `GOOGLE_REDIRECT_URI=http://<IP-LAN>:8000/api/v1/auth/google/callback`; daftarkan redirect URI tersebut di Google Console; jalankan backend dengan `php artisan serve --host=0.0.0.0 --port=8000`. Vite sudah listen di `0.0.0.0`.
6. Biarkan `SESSION_DOMAIN=null` agar cookie session bersifat host-only dan tetap bekerja untuk `localhost` maupun IP LAN. Host `FRONTEND_URL` otomatis ditambahkan ke `SANCTUM_STATEFUL_DOMAINS`.

---

## 8. Log Perubahan
- **2026-12-03:** Pembuatan modul Autentikasi Google & Profil (login OAuth 2.0 satu alur dengan Google Calendar, isolasi data per `user_id`, halaman Login/Profil, navbar Profil, dan logout).
- **2026-12-04:** Penambahan Kartu Notifikasi & Pengingat pada Profil (izin Web Push, jam pengingat jurnal, toggle deadline H-1/2 jam, uji notifikasi) beserta endpoint `push/*` dan `notification-preferences`. Desain mengikuti palet hangat DESIGN; isolasi `user_id` dan WIB tidak berubah.
