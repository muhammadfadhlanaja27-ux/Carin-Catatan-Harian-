import React from 'react';

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// Level kehijauan bertingkat sesuai jumlah jurnal hari itu.
function levelClass(count) {
  if (count === 0) return 'bg-light-surface-container-high';
  if (count <= 2) return 'bg-success/30';
  if (count <= 4) return 'bg-success/60';
  if (count <= 6) return 'bg-success/80';
  return 'bg-success';
}

function fmtTanggal(iso) {
  const d = new Date(`${iso}T00:00:00`);
  const tahun = d.getFullYear() === new Date().getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `${d.getDate()} ${BULAN[d.getMonth()]}${tahun}`;
}

// Jalur streak aktif: hari berurutan ber-jurnal di ujung data
// (backend menghitung dari hari ini, atau kemarin bila hari ini belum ada).
function jalurStreak(heatmap) {
  let end = heatmap.length - 1;
  while (end >= 0 && heatmap[end].count === 0) end -= 1;
  let start = end;
  while (start > 0 && heatmap[start - 1].count > 0) start -= 1;
  return { start, end, ada: end >= 0 && heatmap[end].count > 0 };
}

export default function StreakHeatmap({ streak, heatmap }) {
  if (!streak || !heatmap?.length) return null;

  // Sel grid berjalan kolom-per-minggu (7 baris = Minggu..Sabtu),
  // jadi hari pertama perlu offset agar kolom minggu rapi.
  const offset = new Date(`${heatmap[0].date}T00:00:00`).getDay();
  const { start, end, ada } = jalurStreak(heatmap);
  const tanggalStreak = new Set(
    ada ? heatmap.slice(start, end + 1).map((d) => d.date) : [],
  );
  const rentang = !ada
    ? null
    : end > start
      ? `${fmtTanggal(heatmap[start].date)} → ${fmtTanggal(heatmap[end].date)}`
      : fmtTanggal(heatmap[end].date);

  return (
    <section
      aria-label="Streak dan heatmap jurnal"
      className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
    >
      <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
        <p className="inline-flex items-center gap-1 rounded-full border border-success/40 bg-success/10 px-gutter-sm py-1 font-label text-label-md text-light-on-surface">
          🔥 {streak.current} hari berturut-turut
        </p>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Rekor {streak.best} hari
        </p>
      </div>
      {rentang && (
        <p className="font-body text-body-sm text-light-on-surface-variant -mt-2">
          📅 Streak {rentang}
        </p>
      )}
      <div className="overflow-x-auto pb-1">
        <div className="grid grid-flow-col grid-rows-7 gap-1 w-max px-1">
          {Array.from({ length: offset }).map((_, i) => (
            <span key={`pad-${i}`} className="w-3 h-3" aria-hidden="true" />
          ))}
          {heatmap.map((day) => (
            <span
              key={day.date}
              title={
                tanggalStreak.has(day.date)
                  ? `${day.date}: ${day.count} jurnal (streak)`
                  : `${day.date}: ${day.count} jurnal`
              }
              className={`w-3 h-3 rounded-[3px] ${levelClass(day.count)}${
                tanggalStreak.has(day.date)
                  ? ' ring-2 ring-success ring-offset-1 ring-offset-light-surface-container-lowest'
                  : ''
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
