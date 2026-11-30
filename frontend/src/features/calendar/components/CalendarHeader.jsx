import React from 'react';
import { formatMonthYearIndo } from '../../../utils/date';

export default function CalendarHeader({
  currentMonth,
  onPrevMonth,
  onNextMonth,
  onGoToToday,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-gutter-sm pb-1">
      <div className="flex items-center gap-3">
        <h2 className="font-headline text-headline-md text-light-on-surface whitespace-nowrap">
          {formatMonthYearIndo(currentMonth)}
        </h2>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="Bulan sebelumnya"
            className="w-8 h-8 rounded-full border border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-center text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-md">chevron_left</span>
          </button>

          <button
            type="button"
            onClick={onNextMonth}
            aria-label="Bulan berikutnya"
            className="w-8 h-8 rounded-full border border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-center text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-md">chevron_right</span>
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={onGoToToday}
        className="px-3.5 py-1.5 rounded-full bg-light-surface-container border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
      >
        Hari Ini
      </button>
    </div>
  );
}
