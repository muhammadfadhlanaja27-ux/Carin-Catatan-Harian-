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
assert.equal(isRedDate('2026-08-17', false), true); // libur hari biasa
assert.equal(isRedDate('2026-12-30', false), false); // hari kerja biasa
assert.equal(isRedDate('2026-12-30', true), true); // akhir pekan
assert.equal(isRedDate('2025-12-25', false), false); // tahun tanpa data
// Jumlah entri: 2026 = 17 libur + 8 cuti, 2027 = 18 libur + 8 cuti
assert.equal(Object.keys(HOLIDAYS).length, 51);
console.log('holidays.check OK:', Object.keys(HOLIDAYS).length, 'tanggal');
