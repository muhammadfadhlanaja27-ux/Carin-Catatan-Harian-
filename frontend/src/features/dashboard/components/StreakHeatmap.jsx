import React from 'react';

// Level kehijauan bertingkat sesuai jumlah jurnal hari itu.
function levelClass(count) {
  if (count === 0) return 'bg-light-surface-container-high';
  if (count <= 2) return 'bg-success/30';
  if (count <= 4) return 'bg-success/60';
  if (count <= 6) return 'bg-success/80';
  return 'bg-success';
}

export default function StreakHeatmap({ streak, heatmap }) {
  if (!streak || !heatmap?.length) return null;

  // Sel grid berjalan kolom-per-minggu (7 baris = Minggu..Sabtu),
  // jadi hari pertama perlu offset agar kolom minggu rapi.
  const offset = new Date(`${heatmap[0].date}T00:00:00`).getDay();

  return (
    <section
      aria-label="Streak dan heatmap jurnal"
      className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
    >
      <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
        <p className="font-label text-label-md text-light-on-surface">
          🔥 {streak.current} hari berturut-turut
        </p>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Rekor {streak.best} hari
        </p>
      </div>
      <div className="overflow-x-auto pb-1">
        <div className="grid grid-flow-col grid-rows-7 gap-1 w-max">
          {Array.from({ length: offset }).map((_, i) => (
            <span key={`pad-${i}`} className="w-3 h-3" aria-hidden="true" />
          ))}
          {heatmap.map((day) => (
            <span
              key={day.date}
              title={`${day.date}: ${day.count} jurnal`}
              className={`w-3 h-3 rounded-[3px] ${levelClass(day.count)}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
