# Tanggal Merah di Kalender Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menandai tanggal merah (Sabtu, Minggu, libur nasional, dan cuti bersama Indonesia) di grid Kalender Carin dengan sel merah.

**Architecture:** Murni frontend. Daftar libur nasional + cuti bersama 2026 & 2027 (sumber: SKB 3 Menteri) dihardcode di satu file util baru; `CalendarGrid.jsx` menghitung `isRed` per sel dan menerapkan warna `light-error-container`. Tanpa perubahan backend, API, database, atau warna baru.

**Tech Stack:** React 19, Tailwind CSS 3 (token warna `light-error-container` / `light-on-error-container` sudah ada), Vite, oxlint.

**Spec:** Desain yang disetujui user di sesi ini (brainstorming 2026-12-30) + `docs/features/03-kalender.md`.

## Global Constraints

- Zona waktu acuan tetap `Asia/Jakarta` (WIB); tidak ada perubahan logika waktu.
- Tidak menyentuh backend, route `/api/v1/calendar`, database, atau `SCHEMA_API.md`.
- Tidak menambah dependensi npm baru.
- Tidak menambah warna Tailwind baru (pakai token `light-error-container` #FFDAD6 dan `light-on-error-container` #93000A yang sudah ada).
- Prioritas gaya sel: `selected` > `today` (ring) > merah; gaya "hari kerja kosong" (border putus-putus) tidak dipakai pada tanggal merah.
- Dots jurnal (hijau) dan deadline tetap tampil di sel merah.
- Sel di luar bulan (`isCurrentMonth === false`) tidak diubah.

## Review Focus

- **Tanggal merah jatuh hari biasa (mis. 17 Agustus 2026, Senin):** harus merah, bukan "hari kerja kosong" putus-putus → diuji assert di check script: `isRedDate('2026-08-17') === true`.
- **Hari kerja biasa bukan libur (mis. 2026-12-30, Rabu):** tidak boleh merah → assert `isRedDate('2026-12-30') === false`.
- **Cuti bersama vs libur nasional:** keduanya merah, nama di tooltip membedakan → assert nama cuti bersama (`2026-02-16`) dan libur (`2026-01-01`) sama-sama ada di map.
- **Sel terpilih vs merah:** saat tanggal terpilih adalah akhir pekan, gaya `selected` (bg primary) menang, tidak ada bg merah → verifikasi visual di dev server.
- **Tahun tanpa data libur (mis. 2025):** hanya akhir pekan yang merah, tidak error/null → assert `getHolidayName('2025-12-25') === undefined`.
- **Dots di sel merah:** jurnal & deadline tetap terlihat → verifikasi visual (bulanan ada data jurnal).

---

### Task 1: File data libur + helper `isRedDate` dengan check script

**Files:**
- Create: `frontend/src/utils/holidays.js`
- Create: `frontend/scripts/holidays.check.js`

**Interfaces:**
- Produces (dipakai Task 2):
  - `HOLIDAYS`: object `{ 'YYYY-MM-DD': 'Nama Libur' }` (readonly, 2026 & 2027, libur nasional + cuti bersama; nilai cuti bersama diawali `Cuti Bersama: `)
  - `getHolidayName(dateStr: string): string | undefined`
  - `isRedDate(dateStr: string, isWeekend: boolean): boolean` → `true` jika `isWeekend` atau `dateStr` ada di `HOLIDAYS`

- [ ] **Step 1: Tulis check script yang gagal**

`frontend/scripts/holidays.check.js` (ESM, pola sama dengan `notesHtml.check.js`, pakai `node:assert/strict`, exit non-zero jika gagal):

```js
import assert from 'node:assert/strict';
import { HOLIDAYS, getHolidayName, isRedDate } from '../src/utils/holidays.js';

// Libur nasional
assert.equal(getHolidayName('2026-01-01'), 'Tahun Baru 2026 Masehi');
assert.equal(getHolidayName('2026-08-17'), 'Proklamasi Kemerdekaan RI');
assert.equal(getHolidayName('2027-03-10'), 'Idul Fitri 1448 Hijriah');
// Cuti bersama
assert.equal(getHolidayName('2026-02-16'), 'Cuti Bersama: Tahun Baru Imlek');
assert.equal(getHolidayName('2027-03-09'), 'Cuti Bersama: Idul Fitri 1448 Hijriah');
// Tahun tanpa data
assert.equal(getHolidayName('2025-12-25'), undefined);
// isRedDate
assert.equal(isRedDate('2026-08-17', false), true);   // libur hari biasa
assert.equal(isRedDate('2026-12-30', false), false);  // hari kerja biasa
assert.equal(isRedDate('2026-12-30', true), true);    // akhir pekan
assert.equal(isRedDate('2025-12-25', false), false);  // tahun tanpa data
// Jumlah entri: 2026 = 17 libur + 8 cuti, 2027 = 18 libur + 8 cuti
assert.equal(Object.keys(HOLIDAYS).length, 51);
console.log('holidays.check OK:', Object.keys(HOLIDAYS).length, 'tanggal');
```

- [ ] **Step 2: Jalankan untuk memastikan gagal**

Run: `node frontend/scripts/holidays.check.js` (dari root repo Carin)
Expected: FAIL — `Cannot find module .../holidays.js`

- [ ] **Step 3: Buat `frontend/src/utils/holidays.js`**

Isi: `export const HOLIDAYS = { ... }` berisi 51 entri berikut (tanggal resmi SKB 3 Menteri; data2026 dari SKB 1497/2/5-2025, data 2027 dari SKB 1205/3/2-2026), lalu:

```js
export function getHolidayName(dateStr) { /* return HOLIDAYS[dateStr] */ }
export function isRedDate(dateStr, isWeekend) {
  return Boolean(isWeekend) || Boolean(HOLIDAYS[dateStr]);
}
```

Entri 2026 (25): `01-01` Tahun Baru 2026 Masehi · `01-16` Isra Mikraj Nabi Muhammad SAW · `02-16` Cuti Bersama: Tahun Baru Imlek · `02-17` Tahun Baru Imlek 2577 Kongzili · `03-18` Cuti Bersama: Hari Suci Nyepi · `03-19` Hari Suci Nyepi (Tahun Baru Saka 1948) · `03-20` Cuti Bersama: Idul Fitri 1447 Hijriah · `03-21` Idul Fitri 1447 Hijriah · `03-22` Idul Fitri 1447 Hijriah · `03-23` Cuti Bersama: Idul Fitri 1447 Hijriah · `03-24` Cuti Bersama: Idul Fitri 1447 Hijriah · `04-03` Wafat Yesus Kristus · `04-05` Kebangkitan Yesus Kristus (Paskah) · `05-01` Hari Buruh Internasional · `05-14` Kenaikan Yesus Kristus · `05-15` Cuti Bersama: Kenaikan Yesus Kristus · `05-27` Idul Adha 1447 Hijriah · `05-28` Cuti Bersama: Idul Adha 1447 Hijriah · `05-31` Hari Raya Waisak 2570 BE · `06-01` Hari Lahir Pancasila · `06-16` 1 Muharam Tahun Baru Islam 1448 Hijriah · `08-17` Proklamasi Kemerdekaan RI · `08-25` Maulid Nabi Muhammad SAW · `12-24` Cuti Bersama: Kelahiran Yesus Kristus · `12-25` Kelahiran Yesus Kristus.

Entri 2027 (26): `01-01` Tahun Baru 2027 Masehi · `01-05` Isra Mikraj Nabi Muhammad SAW 1448 Hijriah · `02-05` Cuti Bersama: Tahun Baru Imlek · `02-06` Tahun Baru Imlek 2578 Kongzili · `03-08` Hari Suci Nyepi (Tahun Baru Saka 1949) · `03-09` Cuti Bersama: Idul Fitri 1448 Hijriah · `03-10` Idul Fitri 1448 Hijriah · `03-11` Idul Fitri 1448 Hijriah · `03-12` Cuti Bersama: Idul Fitri 1448 Hijriah · `03-15` Cuti Bersama: Idul Fitri 1448 Hijriah · `03-25` Cuti Bersama: Wafat Yesus Kristus · `03-26` Wafat Yesus Kristus · `03-28` Kebangkitan Yesus Kristus (Paskah) · `05-01` Hari Buruh Internasional · `05-06` Kenaikan Yesus Kristus · `05-17` Idul Adha 1448 Hijriah · `05-18` Cuti Bersama: Idul Adha 1448 Hijriah · `05-19` Cuti Bersama: Hari Raya Waisak 2571 BE · `05-20` Hari Raya Waisak 2571 BE · `06-01` Hari Lahir Pancasila · `06-06` 1 Muharam Tahun Baru Islam 1449 Hijriah · `08-15` Maulid Nabi Muhammad SAW · `08-17` Proklamasi Kemerdekaan RI · `12-24` Cuti Bersama: Kelahiran Yesus Kristus · `12-25` Kelahiran Yesus Kristus · `12-26` Isra Mikraj Nabi Muhammad SAW 1449 Hijriah.

(Total 25 + 26 = 51 entri. Komentar di file: `// Sumber: SKB 3 Menteri libur nasional & cuti bersama 2026 (1497/2/5-2025) & 2027 (1205/3/2-2026).`)

- [ ] **Step 4: Jalankan check sampai lulus**

Run: `node frontend/scripts/holidays.check.js`
Expected: `holidays.check OK: 51 tanggal`

- [ ] **Step 5: Commit**

```bash
git add frontend/src/utils/holidays.js frontend/scripts/holidays.check.js
git commit -m "feat(kalender): data libur nasional/cuti bersama 2026-2027 + helper isRedDate"
```

---

### Task 2: Sel merah di `CalendarGrid.jsx`

**Files:**
- Modify: `frontend/src/features/calendar/components/CalendarGrid.jsx`

**Interfaces:**
- Consumes: `getHolidayName`, `isRedDate` dari `../src/utils/holidays.js` (path relatif: `../../../utils/holidays.js`)

- [ ] **Step 1: Tambah import**

```js
import { isRedDate, getHolidayName } from '../../../utils/holidays.js';
```

- [ ] **Step 2: Hitung `isRed` dan `holidayName` di dalam loop sel**

Setelah `const hasDeadline = ...`:

```js
const isRed = isRedDate(dateStr, isWeekend);
const holidayName = getHolidayName(dateStr);
```

- [ ] **Step 3: Terapkan gaya (prioritas selected > today > merah)**

- `isEmptyWorkday` diberi syarat tambahan `&& !isRed`.
- Cabang gaya: `isSelected` (tidak berubah) → else `isRed` → `bg-light-error-container text-light-on-error-container` → else `isEmptyWorkday` (tidak berubah) → else default (tidap berubah).
- `ring today` tidak berubah (ring tetap di atas bg merah).
- `title`: jika `holidayName` ada → `` `${dayNumber}: ${holidayName}` `` (menggantikan cabang hasJournal/hasDeadline); cabang lama tetap untuk tanggal non-libur.

- [ ] **Step 4: Legend — tambah item setelah "Deadline tugas"**

```jsx
<span className="inline-flex items-center gap-1.5">
  <span className="w-3 h-3 rounded bg-light-error-container border border-light-outline-variant/60"></span>
  <span>Tanggal merah</span>
</span>
```

- [ ] **Step 5: Verifikasi lokal**

Run (dari `frontend/`): `npm run lint` → tanpa error baru; `npm run build` → sukses; `node scripts/holidays.check.js` → OK.
Lalu `npm run dev` + cek visual via browser: Desember 2026 (akhir pekan merah, 24-25 Des merah), Maret 2027 (8-15 Mar merah), hari kerja biasa tidak merah, tanggal terpilih tetap tampil terpilih, dots jurnal/deadline tetap terlihat di sel merah.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/features/calendar/components/CalendarGrid.jsx
git commit -m "feat(kalender): tandai tanggal merah (akhir pekan + libur nasional/cuti bersama)"
```

---

### Task 3: Dokumentasi

**Files:**
- Modify: `docs/features/03-kalender.md`
- Modify: `AGENTS.md`

- [ ] **Step 1: `03-kalender.md`**

- Bagian 2 butir "Indikator Visual pada Tanggal": tambah baris baru — **Tanggal merah:** Sabtu, Minggu, libur nasional, dan cuti bersama Indonesia tampil dengan sel `#FFDAD6` dan angka `#93000A`; tooltip memuat nama libur; libur nasional/cuti bersama berasal dari `frontend/src/utils/holidays.js` (SKB 3 Menteri, 2026 & 2027), akhir pekan dari `generateCalendarCells`. Gaya "hari kerja kosong" tidak dipakai pada tanggal merah; angka jurnal/deadline tetap tampil.
- Bagian 6 Log Perubahan: tambah `- **v1.10:** ...` merangkum di atas.

- [ ] **Step 2: `AGENTS.md`**

Tambah satu baris changelog bertanggal `2026-12-30` pada daftar changelog: penambahan penanda tanggal merah di Kalender (akhir pekan + libur nasional/cuti bersama 2026–2027 hardcoded di frontend, tanpa perubahan API/DB/pagination/WIB).

- [ ] **Step 3: Commit**

```bash
git add docs/features/03-kalender.md AGENTS.md
git commit -m "docs(kalender): spesifikasi & changelog penanda tanggal merah"
```
