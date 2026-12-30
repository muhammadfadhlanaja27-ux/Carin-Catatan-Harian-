import React from 'react';
import { generateCalendarCells } from '../../../utils/date';
import { isRedDate, getHolidayName } from '../../../utils/holidays';
import { useStaggerReveal } from '../../../hooks/useStaggerReveal';

export default function CalendarGrid({
  currentMonth,
  selectedDate,
  onSelectDate,
  daysData = {},
  todayDate,
}) {
  const cells = generateCalendarCells(currentMonth);
  const staggerRef = useStaggerReveal(currentMonth);

  const dayHeaders = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Day headers */}
      <div className="grid grid-cols-7 text-center font-label text-label-sm text-light-on-surface-variant">
        {dayHeaders.map((header) => (
          <span key={header}>{header}</span>
        ))}
      </div>

      {/* Calendar Grid */}
      <div ref={staggerRef} className="grid grid-cols-7 gap-1.5 text-center tabular-nums">
        {cells.map((cell) => {
          const { dateStr, dayNumber, isCurrentMonth, isWeekend } = cell;
          const isSelected = selectedDate === dateStr;
          const isToday = todayDate === dateStr;

          // Day metadata from backend
          const dayInfo = daysData[dateStr] || {};
          const hasJournal = Boolean(dayInfo.has_journal);
          const hasDeadline = Boolean(dayInfo.deadlines && dayInfo.deadlines.length > 0);
          const isCustomHoliday = Boolean(dayInfo.is_custom_holiday);
          const isRed = isRedDate(dateStr, isWeekend) || isCustomHoliday;
          const holidayName =
            getHolidayName(dateStr) || (isCustomHoliday ? 'Tanggal merah (ditandai sendiri)' : undefined);

          // Empty workday check (is weekday, in current month, on or before today, no journal)
          const isEmptyWorkday =
            isCurrentMonth &&
            !isWeekend &&
            !isRed &&
            !hasJournal &&
            dateStr <= todayDate;

          if (!isCurrentMonth) {
            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => onSelectDate(dateStr)}
                className="py-2.5 rounded-lg flex flex-col items-center justify-center gap-1 text-light-on-surface-variant/40 hover:bg-light-surface-container-low transition-colors duration-state-change"
              >
                <span className="font-body text-body-sm">{dayNumber}</span>
                <span className="h-1.5"></span>
              </button>
            );
          }

          let buttonClasses =
            'cal-day py-2 rounded-lg flex flex-col items-center justify-center gap-1 transition-colors duration-state-change relative ';

          if (isSelected) {
            buttonClasses += 'bg-light-primary text-light-on-primary shadow-sm';
          } else if (isRed) {
            buttonClasses += 'bg-light-error-container text-light-on-error-container';
          } else if (isEmptyWorkday) {
            buttonClasses +=
              'bg-light-surface-container border border-dashed border-light-outline-variant hover:bg-light-surface-container-high text-light-on-surface';
          } else {
            buttonClasses +=
              'hover:bg-light-surface-container-low text-light-on-surface';
          }

          if (isToday && !isSelected) {
            buttonClasses += ' ring-2 ring-light-primary ring-offset-1';
          }

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDate(dateStr)}
              className={buttonClasses}
              title={
                holidayName
                  ? `${dayNumber}: ${holidayName}`
                  : hasJournal
                  ? `${dayNumber}: Jurnal tercatat`
                  : hasDeadline
                  ? `${dayNumber}: Ada deadline tugas`
                  : `${dayNumber}`
              }
            >
              <span className="font-label text-label-md">{dayNumber}</span>

              {/* Dots Indicator */}
              <div className="flex items-center gap-1 h-1.5">
                {hasJournal && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-success-container' : 'bg-success'
                    }`}
                  ></span>
                )}
                {hasDeadline && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-urgent-container' : 'bg-urgent'
                    }`}
                  ></span>
                )}
                {!hasJournal && !hasDeadline && <span className="w-1.5 h-1.5"></span>}
              </div>
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-sm border-t border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-success"></span>
          <span>Jurnal terisi</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-urgent"></span>
          <span>Deadline tugas</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-light-error-container border border-light-outline-variant/60"></span>
          <span>Tanggal merah</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-light-surface-container border border-dashed border-light-outline-variant"></span>
          <span>Hari kerja kosong</span>
        </span>
      </div>
    </div>
  );
}
