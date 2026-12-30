# Tanggal Merah Custom Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** User bisa menandai tanggal tertentu (mis. libur kantor) sebagai merah dari panel detail Kalender; tanggal itu jadi merah di grid, indikator "hari kerja kosong" hilang, dan pengingat jurnal 17:00 tidak dikirim.

**Architecture:** Tabel baru `custom_holidays` (scoped `user_id`) + satu endpoint toggle `POST /api/v1/calendar/red-dates/toggle`; flag `is_custom_holiday` ikut payload `GET /api/v1/calendar`; `SendJournalReminder` melewati user yang punya custom holiday hari ini; frontend menggabungkan flag dengan data libur statis yang sudah ada.

**Tech Stack:** Laravel (Sanctum, phpunit + sqlite :memory:), React 19 + Tailwind (token warna sudah ada), Vite, oxlint.

**Spec:** Desain yang disetujui user 2026-12-30 (brainstorming) + `docs/features/03-kalender.md`.

## Global Constraints

- Zona waktu acuan `Asia/Jakarta` (WIB); tidak ada perubahan logika waktu.
- Semua data baru terikat `user_id` yang login (`auth:sanctum`); tidak ada endpoint publik baru.
- Tidak menambah dependensi npm/composer baru; tidak menambah warna Tailwind.
- Pagination default `10` dan payload lama tidak berubah — hanya **tambah** field `is_custom_holiday`.
- Libur nasional/cuti bersama hardcoded di `frontend/src/utils/holidays.js` tetap sumber tunggal untuk tanggal merah statis; backend tidak mengetahuinya (pengingat pada hari libur nasional tetap seperti perilaku lama — di luar scope).
- Endpoint baru memakai validasi format tanggal `date_format:Y-m-d` (422 jika salah).

## Review Focus

- **Toggle dua kali** → on lalu off (row hilang, `is_custom_holiday` kembali false) → test `test_toggle_adds_then_removes`.
- **Isolasi antar user** → user B tidak melihat/menghapus custom holiday user A → test `test_toggle_is_scoped_per_user`.
- **Payload kalender** → tanggal ter-mark `is_custom_holiday: true`, tanggal lain `false` → test `test_calendar_payload_includes_flag`.
- **Pengingat** → user dengan custom holiday hari ini tidak di-push, user lain tetap → test `test_journal_reminder_skips_user_with_custom_holiday` (mock `WebPushService`).
- **Tanggal tidak valid** → `POST` dengan `date: "15-12-2026"` → 422 → test `test_toggle_rejects_invalid_date`.
- **Frontend: tombol muncul/hilang** → hari biasa tanpa libur menampilkan "Tandai Tanggal Merah"; Sabtu/Minggu/libur nasional tidak menampilkan tombol; setelah ditandai muncul "Batalkan" → verifikasi visual render terisolasi.

---

### Task 1: Backend — tabel, model, endpoint toggle, payload kalender, test

**Files:**
- Create: `backend/database/migrations/2026_12_30_000001_create_custom_holidays_table.php`
- Create: `backend/app/Models/CustomHoliday.php`
- Modify: `backend/app/Http/Controllers/Api/CalendarController.php`
- Modify: `backend/routes/api.php`
- Test: `backend/tests/Feature/CustomHolidayTest.php`

**Interfaces:**
- Produces:
  - Tabel `custom_holidays`: `id`, `user_id` (FK → users, cascade), `date` (`DATE`), `timestamps`, unique `(user_id, date)`.
  - `CustomHoliday` (fillable `user_id`, `date`; relasi `belongsTo(User)`).
  - `POST /api/v1/calendar/red-dates/toggle` body `{date}` → `{success, message, data: {date, is_custom_holiday: bool}}`; 422 format salah.
  - Field `is_custom_holiday: bool` pada setiap entri `days` di `GET /api/v1/calendar`.

- [ ] **Step 1: Tulis test yang gagal** — `backend/tests/Feature/CustomHolidayTest.php` (pakai `RefreshDatabase` + `Sanctum::actingAs($user)`):

```php
public function test_toggle_adds_then_removes(): void
{
    Sanctum::actingAs($user = User::factory()->create());
    $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-12-15'])
        ->assertOk()->assertJsonPath('data.is_custom_holiday', true);
    $this->assertDatabaseHas('custom_holidays', ['user_id' => $user->id, 'date' => '2026-12-15']);
    $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-12-15'])
        ->assertOk()->assertJsonPath('data.is_custom_holiday', false);
    $this->assertDatabaseMissing('custom_holidays', ['user_id' => $user->id, 'date' => '2026-12-15']);
}

public function test_toggle_rejects_invalid_date(): void
{
    Sanctum::actingAs(User::factory()->create());
    $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '15-12-2026'])->assertStatus(422);
    $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-13-40'])->assertStatus(422);
}

public function test_toggle_is_scoped_per_user(): void
{
    $a = User::factory()->create(); $b = User::factory()->create();
    Sanctum::actingAs($a);
    $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-12-15'])->assertOk();
    Sanctum::actingAs($b);
    $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-12-15'])->assertOk();
    $this->assertSame(1, \App\Models\CustomHoliday::where('date', '2026-12-15')->where('user_id', $a->id)->count());
    $this->assertSame(1, \App\Models\CustomHoliday::where('date', '2026-12-15')->where('user_id', $b->id)->count());
    // toggle user B kedua kali tidak menghapus milik user A
    Sanctum::actingAs($b);
    $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-12-15'])->assertJsonPath('data.is_custom_holiday', false);
    $this->assertSame(1, \App\Models\CustomHoliday::where('date', '2026-12-15')->where('user_id', $a->id)->count());
}

public function test_calendar_payload_includes_flag(): void
{
    Sanctum::actingAs($user = User::factory()->create());
    $this->postJson('/api/v1/calendar/red-dates/toggle', ['date' => '2026-12-15'])->assertOk();
    $json = $this->getJson('/api/v1/calendar?month=2026-12')->assertOk()->json();
    $this->assertTrue($json['data']['days']['2026-12-15']['is_custom_holiday']);
    $this->assertFalse($json['data']['days']['2026-12-16']['is_custom_holiday']);
}
```

Catatan: `User::factory()` — jika project tidak punya factory, ganti dengan `User::create([...])` mengikuti pola test yang ada (cek `tests/Feature/` lain saat eksekusi).

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run (dari `backend/`): `php artisan test --filter=CustomHolidayTest`
Expected: FAIL (route 404 / tabel tidak ada)

- [ ] **Step 3: Buat migrasi + model**

Migrasi (ikuti pola `2026_12_04_000011_create_notification_preferences_table.php`):

```php
Schema::create('custom_holidays', function (Blueprint $table) {
    $table->id();
    $table->foreignId('user_id')->constrained('users')->onDelete('cascade');
    $table->date('date');
    $table->timestamps();
    $table->unique(['user_id', 'date']);
});
```

`App\Models\CustomHoliday`: `protected $fillable = ['user_id', 'date'];` + `public function user() { return $this->belongsTo(User::class); }`. (Cast `date` tidak wajib.)

- [ ] **Step 4: Endpoint toggle di `CalendarController`**

```php
public function toggleRedDate(Request $request): JsonResponse
{
    $validated = $request->validate(['date' => ['required', 'date_format:Y-m-d']]);
    $user = $request->user();
    $existing = CustomHoliday::where('user_id', $user->id)->where('date', $validated['date'])->first();
    if ($existing) { $existing->delete(); $marked = false; }
    else { CustomHoliday::create(['user_id' => $user->id, 'date' => $validated['date']]); $marked = true; }
    return response()->json([
        'success' => true,
        'message' => $marked ? 'Tanggal ditandai merah' : 'Penanda tanggal merah dihapus',
        'data' => ['date' => $validated['date'], 'is_custom_holiday' => $marked],
    ]);
}
```

Route di dalam group `auth:sanctum` (dekat `Route::get('/calendar', ...)`):
`Route::post('/calendar/red-dates/toggle', [CalendarController::class, 'toggleRedDate']);`

- [ ] **Step 5: Flag di payload `GET /calendar`**

Di `index()`, setelah ambil `$tasks`:
`$customDates = CustomHoliday::whereBetween('date', [$startDate->toDateString(), $endDate->toDateString()])->where('user_id', $user->id)->pluck('date')->flip()->all();`
Di array `$daysData[$dateStr]` tambah:
`'is_custom_holiday' => isset($customDates[$dateStr]),`

- [ ] **Step 6: Jalankan test sampai lulus**

Run: `php artisan test --filter=CustomHolidayTest` → PASS (4 test). Lalu `php artisan test` penuh → semua test lama tetap lulus.

- [ ] **Step 7: Commit**

```bash
git add backend/database/migrations backend/app/Models/CustomHoliday.php backend/app/Http/Controllers/Api/CalendarController.php backend/routes/api.php backend/tests/Feature/CustomHolidayTest.php
git commit -m "feat(kalender): tabel custom_holidays + endpoint toggle + flag is_custom_holiday"
```

---

### Task 2: Pengingat jurnal melewati custom holiday

**Files:**
- Modify: `backend/app/Console/Commands/SendJournalReminder.php`
- Modify: `backend/tests/Feature/SendJournalReminderTest.php` (tambah 1 metode test; file sudah punya helper `makeUserWithSubscription`)

**Interfaces:**
- Consumes: `App\Models\CustomHoliday`.

- [ ] **Step 1: Tulis test yang gagal** — tambahkan metode ini ke `SendJournalReminderTest` (plus `use App\Models\CustomHoliday;`):

```php
public function test_skips_user_with_custom_holiday_today(): void
{
    Carbon::setTestNow(Carbon::parse('2026-12-07 17:00:00', 'Asia/Jakarta')); // Senin
    $holidayUser = $this->makeUserWithSubscription();
    $normalUser = $this->makeUserWithSubscription();
    CustomHoliday::create(['user_id' => $holidayUser->id, 'date' => '2026-12-07']);

    $this->mock(WebPushService::class, function ($mock) use ($normalUser) {
        $mock->shouldReceive('send')
            ->once()
            ->withArgs(fn ($target) => $target->is($normalUser))
            ->andReturn(1);
    });

    Artisan::call('notifications:journal');

    $this->assertNull(NotificationPreference::where('user_id', $holidayUser->id)->first()->last_journal_reminder_date);
    $this->assertNotNull(NotificationPreference::where('user_id', $normalUser->id)->first()->last_journal_reminder_date);
}
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run (dari `backend/`): `php artisan test --filter=test_skips_user_with_custom_holiday_today` → FAIL (send dipanggil untuk kedua user / unexpected argument)

- [ ] **Step 3: Implement skip di `SendJournalReminder::handle`**

Setelah `$today = $now->toDateString();` (pindahkan definisi `$today` ke atas bersama cek weekend):

```php
$holidayUserIds = CustomHoliday::where('date', $today)->pluck('user_id')->all();
```

Di dalam loop preferences, paling atas badan loop:

```php
if (in_array($preference->user_id, $holidayUserIds, true)) {
    continue;
}
```

- [ ] **Step 4: Jalankan test**

Run: `php artisan test --filter=SendJournalReminderTest` → PASS semua; lalu `php artisan test` penuh → PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/app/Console/Commands/SendJournalReminder.php backend/tests/Feature/SendJournalReminderTest.php
git commit -m "feat(kalender): pengingat jurnal dilewati pada tanggal merah custom"
```

---

### Task 3: Frontend — flag merah + tombol tandai di panel detail

**Files:**
- Modify: `frontend/src/services/api.js`
- Modify: `frontend/src/features/calendar/components/CalendarGrid.jsx`
- Modify: `frontend/src/features/calendar/components/CalendarDetailPanel.jsx`
- Modify: `frontend/src/features/calendar/CalendarPage.jsx`

**Interfaces:**
- Consumes: `is_custom_holiday` (bool) dari `daysData[dateStr]`; `isRedDate(dateStr, isWeekend)` / `getHolidayName(dateStr)` dari `../../../utils/holidays`.
- Produces: `toggleRedDate(date): Promise<{date, is_custom_holiday}>` (api.js).

- [ ] **Step 1: `api.js` — tambah setelah `fetchCalendarData`**

```js
export async function toggleRedDate(date) {
  const res = await apiFetch('/calendar/red-dates/toggle', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date }),
  });
  if (!res.ok) throw await readError(res, 'Gagal mengubah penanda tanggal merah');
  const json = await res.json();
  return json.data;
}
```

- [ ] **Step 2: `CalendarGrid.jsx` — gabungkan flag**

Ganti dua baris hitungan (setelah `hasDeadline`):

```js
const isCustomHoliday = Boolean(dayInfo.is_custom_holiday);
const isRed = isRedDate(dateStr, isWeekend) || isCustomHoliday;
const holidayName =
  getHolidayName(dateStr) || (isCustomHoliday ? 'Tanggal merah (ditandai sendiri)' : undefined);
```
Sisanya (gaya, `isEmptyWorkday`, `title`, legend) tidak berubah — `isEmptyWorkday` sudah pakai `!isRed`.

- [ ] **Step 3: `CalendarDetailPanel.jsx` — tombol tandai/batalkan**

- Import: `getHolidayName, isRedDate` dari `../../../utils/holidays` dan `toggleRedDate` dari `../../../services/api`.
- Props baru: `onRedDateChanged` (dipanggil setelah toggle berhasil → CalendarPage reload data).
- State lokal: `const [toggling, setToggling] = useState(false);` (import `useState`).
- Hitung kelayakan (di dalam render):

```js
const d = new Date(`${selectedDate}T00:00:00`);
const isWeekend = d.getDay() === 0 || d.getDay() === 6;
const isStaticRed = isRedDate(selectedDate, isWeekend) || Boolean(getHolidayName(selectedDate));
const isCustom = Boolean(dayData?.is_custom_holiday);
const canToggle = !isStaticRed; // hari biasa non-libur saja
```

- Handler:

```js
const handleToggleRed = async () => {
  setToggling(true);
  try { await toggleRedDate(selectedDate); onRedDateChanged?.(); }
  catch (err) { console.error(err); /* tampilkan pesan: state error kecil opsional, cukup console + tidak crash */ }
  finally { setToggling(false); }
};
```

- UI: di `header` panel, di bawah tombol "Buat Jurnal" (atau sebagai baris kedua di bawah header — pilih yang rapi saat eksekusi), tombol sekunder:

```jsx
{canToggle && (
  <button type="button" onClick={handleToggleRed} disabled={toggling}
    className="...style sekunder (outline), ikon material-symbols-outlined 'event_busy'...">
    <span>{isCustom ? 'Batalkan Tanggal Merah' : 'Tandai Tanggal Merah'}</span>
  </button>
)}
```

- [ ] **Step 4: `CalendarPage.jsx` — reload setelah toggle**

```js
const handleRedDateChanged = () => loadCalendar(currentMonth);
...
<CalendarDetailPanel ... onRedDateChanged={handleRedDateChanged} />
```

- [ ] **Step 5: Verifikasi lokal**

Run (dari `frontend/`): `npm run lint` (tanpa warning baru di file yang diubah), `npm run build`, `node scripts/holidays.check.js`.
Visual: render terisolasi sementara (halaman tes seperti sebelumnya, SEMENTARA lalu dihapus) untuk: (a) sel merah muncul saat `daysData['2027-03-15'].is_custom_holiday = true`; (b) tooltip "Tanggal merah (ditandai sendiri)"; (c) tombol "Tandai Tanggal Merah" tampil di panel untuk hari biasa dan tidak tampil untuk Sabtu/libur nasional; (d) tombol berubah jadi "Batalkan" saat flag true.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/services/api.js frontend/src/features/calendar/
git commit -m "feat(kalender): tandai/batalkan tanggal merah dari panel detail"
```

---

### Task 4: Dokumentasi

**Files:**
- Modify: `SCHEMA_API.md`
- Modify: `docs/features/03-kalender.md`
- Modify: `AGENTS.md`

- [ ] **Step 1: `SCHEMA_API.md`**

- Bagian 1 (Struktur Database): tambah `### 1.x. Tabel custom_holidays (Tanggal Merah Custom)` — kolom: `id`, `user_id` (FK cascade), `date` (DATE), `created_at`, `updated_at`, unique `(user_id, date)`.
- Bagian 3.5 Kalender: dokumentasikan `POST /api/v1/calendar/red-dates/toggle` (body `date` `YYYY-MM-DD`, respons `{date, is_custom_holiday}`, 422 format salah) + tambahkan bullet `is_custom_holiday` pada daftar data per tanggal `GET /api/v1/calendar`.
- Cek apakah dokumen ini punya daftar endpoint/TOC lain yang perlu disesuaikan (ikuti pola yang ada).

- [ ] **Step 2: `03-kalender.md`**

- Bagian 2, panel detail: tambah butir — tombol **"Tandai Tanggal Merah"**/**"Batalkan Tanggal Merah"** (hanya untuk hari biasa non-libur), menandai tanggal sebagai merah di grid, menghilangkan indikator "hari kerja kosong", dan menonaktifkan pengingat jurnal harian pada tanggal tersebut; disimpan di tabel `custom_holidays` per user.
- Bagian 4 Endpoint: tambah `POST /api/v1/calendar/red-dates/toggle`.
- Log Perubahan: `- **v1.11:** ...`.

- [ ] **Step 3: `AGENTS.md`** — satu baris changelog `2026-12-30`: tanggal merah custom via panel detail (tabel `custom_holidays`, endpoint toggle, flag di payload kalender, pengingat jurnal dilewati); tanpa perubahan pagination/WIB/Google Calendar.

- [ ] **Step 4: Commit**

```bash
git add SCHEMA_API.md docs/features/03-kalender.md AGENTS.md
git commit -m "docs(kalender): spesifikasi tanggal merah custom (tabel, endpoint, panel)"
```
