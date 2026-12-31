import React from 'react';

export default function Pagination({
  meta,
  onPageChange,
  onPerPageChange,
  perPageOptions = [5, 10, 25, 50],
  hideNav = false,
}) {
  if (!meta || meta.total === 0) return null;

  const { current_page, last_page, total, from, to, per_page } = meta;

  const handlePrev = () => {
    if (current_page > 1) {
      onPageChange(current_page - 1);
    }
  };

  const handleNext = () => {
    if (current_page < last_page) {
      onPageChange(current_page + 1);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-gutter-sm pt-gutter-md border-t border-light-outline-variant/60 font-label text-label-sm text-light-on-surface-variant">
      {/* Range Info & Per-Page Selector */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm">
        <span>
          Menampilkan <span className="font-semibold text-light-on-surface tabular-nums">{from || 0}</span>–
          <span className="font-semibold text-light-on-surface tabular-nums">{to || 0}</span> dari{' '}
          <span className="font-semibold text-light-on-surface tabular-nums">{total}</span>
        </span>

        <span className="hidden sm:inline text-light-outline">|</span>

        <label className="flex items-center gap-1.5">
          <span>Per hal:</span>
          <select
            value={per_page}
            onChange={(e) => onPerPageChange(Number(e.target.value))}
            aria-label="Jumlah data per halaman"
            className="rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1 font-label text-xs sm:text-sm text-light-on-surface focus:border-light-primary focus:ring-0 cursor-pointer"
          >
            {perPageOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Navigation Controls */}
      {!hideNav && (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={handlePrev}
          disabled={current_page <= 1}
          aria-label="Halaman sebelumnya"
          className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined text-base">chevron_left</span>
          <span className="hidden sm:inline">Sebelumnya</span>
        </button>

        <span className="px-2.5 py-1 font-label text-xs sm:text-sm tabular-nums text-light-on-surface">
          {current_page} / {last_page}
        </span>

        <button
          type="button"
          onClick={handleNext}
          disabled={current_page >= last_page}
          aria-label="Halaman berikutnya"
          className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <span className="hidden sm:inline">Berikutnya</span>
          <span className="material-symbols-outlined text-base">chevron_right</span>
        </button>
      </div>
      )}
    </div>
  );
}
