import React, { useState } from 'react';
import { formatDayHeaderIndo } from '../../../utils/date';
import { isRedDate } from '../../../utils/holidays';
import { toggleRedDate } from '../../../services/api';
import { useStaggerReveal } from '../../../hooks/useStaggerReveal';
import { htmlToText } from '../../../utils/notesHtml';

export default function CalendarDetailPanel({
  selectedDate,
  dayData,
  onCreateJournal,
  onOpenJournalDetail,
  onEditTask,
  onRedDateChanged,
}) {
  const [toggling, setToggling] = useState(false);
  const [toggleError, setToggleError] = useState(null);

  const journals = dayData?.journals || [];
  const deadlines = dayData?.deadlines || [];

  // Tombol tandai hanya untuk hari biasa non-libur; Sabtu/Minggu/libur nasional sudah merah.
  const weekday = new Date(`${selectedDate}T00:00:00`).getDay();
  const canToggle = !isRedDate(selectedDate, weekday === 0 || weekday === 6);
  const isCustom = Boolean(dayData?.is_custom_holiday);

  const handleToggleRed = async () => {
    setToggling(true);
    setToggleError(null);
    try {
      await toggleRedDate(selectedDate);
      onRedDateChanged?.();
    } catch (err) {
      console.error(err);
      setToggleError(err.message || 'Gagal mengubah penanda tanggal merah');
    } finally {
      setToggling(false);
    }
  };

  const isEmpty = journals.length === 0 && deadlines.length === 0;
  const staggerRef = useStaggerReveal(
    `${selectedDate}-${journals.length}-${deadlines.length}`
  );

  return (
    <article className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
      <header className="flex items-center justify-between gap-gutter-sm pb-1 border-b border-light-outline-variant/50">
        <div className="min-w-0">
          <p className="font-label text-label-md text-light-on-surface-variant">Ringkasan Tanggal</p>
          <h2 className="font-headline text-headline-md text-light-on-surface truncate">
            {formatDayHeaderIndo(selectedDate)}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => onCreateJournal(selectedDate)}
          className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container transition-colors duration-state-change shadow-sm"
        >
          <span className="material-symbols-outlined text-body-md">add</span>
          <span>Buat Jurnal</span>
        </button>
      </header>

      <div ref={staggerRef} className="flex flex-col gap-gutter-sm">
        {/* Journals on this date */}
        {journals.map((journal) => (
          <div
            key={journal.id}
            onClick={() => onOpenJournalDetail(journal)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onOpenJournalDetail(journal);
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={`Buka detail jurnal ${journal.title}`}
            className="cursor-pointer bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-1 transition-colors duration-state-change hover:border-light-outline outline-none focus-visible:ring-2 focus-visible:ring-light-primary/40"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-sm text-on-success-container bg-success-container px-2.5 py-0.5 rounded-full">
                Jurnal Harian
              </span>
              {journal.tags && journal.tags.length > 0 && (
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  {journal.tags.map((t) => t.name).join(', ')}
                </span>
              )}
            </div>
            <h3 className="font-headline text-title-md text-light-on-surface mt-1 truncate">
              {journal.title}
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">
              {htmlToText(journal.description)}
            </p>
          </div>
        ))}

        {/* Deadlines on this date */}
        {deadlines.map((task) => (
          <div
            key={task.id}
            onClick={() => onEditTask?.(task)}
            className="cursor-pointer bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-1 transition-colors duration-state-change hover:border-light-outline"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-sm text-on-urgent-container bg-urgent-container px-2.5 py-0.5 rounded-full">
                Deadline Tugas
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                {task.priority ? `Prioritas ${task.priority.toUpperCase()}` : ''}
              </span>
            </div>
            <h3 className="font-headline text-title-md text-light-on-surface mt-1 truncate">
              {task.title}
            </h3>
            {task.description && (
              <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">
                {htmlToText(task.description)}
              </p>
            )}
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {task.deadline_time ? `${task.deadline_time} WIB` : 'Sepanjang hari'}
            </p>
          </div>
        ))}

        {isEmpty && (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg text-center flex flex-col items-center justify-center gap-2">
            <span className="material-symbols-outlined text-headline-lg text-light-on-surface-variant">
              event_available
            </span>
            <p className="font-headline text-title-md text-light-on-surface">Tidak ada aktivitas</p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Belum ada catatan jurnal maupun tugas dengan deadline pada tanggal ini.
            </p>
            <button
              type="button"
              onClick={() => onCreateJournal(selectedDate)}
              className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-high transition-colors"
            >
              <span className="material-symbols-outlined text-body-md">edit_note</span>
              <span>Catat Jurnal Tanggal Ini</span>
            </button>
          </div>
        )}
      </div>

      {/* Tandai/batalkan tanggal merah custom */}
      {canToggle && (
        <div className="pt-gutter-sm border-t border-light-outline-variant/50 flex flex-col gap-1">
          <button
            type="button"
            onClick={handleToggleRed}
            disabled={toggling}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm hover:bg-light-surface-container transition-colors duration-state-change disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-body-md">
              {isCustom ? 'event_busy' : 'event_available'}
            </span>
            <span>{isCustom ? 'Batalkan Tanggal Merah' : 'Tandai Tanggal Merah'}</span>
          </button>
          {toggleError && (
            <p className="font-body text-body-sm text-light-error text-center">{toggleError}</p>
          )}
        </div>
      )}
    </article>
  );
}