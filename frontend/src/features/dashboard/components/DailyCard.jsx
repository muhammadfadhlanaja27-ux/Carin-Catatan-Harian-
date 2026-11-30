import React from 'react';
import { formatShortDateIndo } from '../../../utils/date';

export default function DailyCard({ recap, urgentTaskCount = 0, onOpenForm }) {
  const hasJournal = recap?.has_journal;
  const latestJournal = recap?.latest_journal;
  const journalCount = recap?.journal_count || 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
      {/* Primary Banner */}
      <article className="lg:col-span-7 relative overflow-hidden rounded-xl bg-light-primary text-light-on-primary p-gutter-lg flex flex-col justify-between gap-gutter-lg min-h-44">
        <div className="relative z-10 flex items-start justify-between gap-gutter-md">
          <div>
            <p className="font-label text-label-md text-light-on-primary-container">Status Jurnal Hari Ini</p>
            <p className="font-headline text-headline-lg text-light-on-primary mt-1 tabular-nums">
              {hasJournal ? 'Sudah Terisi' : 'Belum Terisi'}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-label text-label-sm ${
              hasJournal
                ? 'bg-success-container text-on-success-container'
                : 'bg-urgent-container text-on-urgent-container'
            }`}
          >
            <span className="material-symbols-outlined text-body-md">
              {hasJournal ? 'check_circle' : 'schedule'}
            </span>
            <span>{formatShortDateIndo(recap?.date) || 'Hari Ini'}</span>
          </span>
        </div>

        <div className="relative z-10 flex flex-col gap-gutter-sm">
          {hasJournal && latestJournal ? (
            <>
              <p className="font-body text-body-sm text-light-on-primary-container font-medium truncate">
                {latestJournal.title}
              </p>
              <div className="flex items-center justify-between gap-gutter-md">
                <div className="flex-1 h-1.5 rounded-full bg-light-primary-container overflow-hidden">
                  <div className="h-full w-full bg-light-on-primary rounded-full"></div>
                </div>
                <a
                  href="#jurnal-tugas"
                  className="inline-flex items-center gap-1 font-label text-label-md text-light-on-primary hover:underline"
                >
                  <span>Lihat Jurnal</span>
                  <span className="material-symbols-outlined text-title-md">chevron_right</span>
                </a>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-between gap-gutter-md">
              <p className="font-body text-body-sm text-light-on-primary-container">
                Yuk catat aktivitas dan progres pekerjaanmu hari ini!
              </p>
              <button
                type="button"
                onClick={onOpenForm}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-title-md">edit_note</span>
                <span>Isi Sekarang</span>
              </button>
            </div>
          )}
        </div>
      </article>

      {/* Summary Highlight Card */}
      <article className="lg:col-span-5 bg-light-surface-container-low border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md">
        <header className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h3 className="font-headline text-title-md text-light-on-secondary-container">Ringkasan Aktivitas</h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">Sorotan hari ini</p>
          </div>
          <span className="font-note text-note-hand text-light-secondary">Tetap konsisten!</span>
        </header>

        <ul className="flex flex-col gap-gutter-xs font-body text-body-sm text-light-on-surface">
          <li className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                hasJournal ? 'bg-success' : 'bg-urgent'
              }`}
            ></span>
            <span>{journalCount} entri jurnal tercatat hari ini</span>
          </li>
          <li className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-urgent shrink-0"></span>
            <span>{urgentTaskCount} tugas mendekati deadline minggu ini</span>
          </li>
        </ul>
      </article>
    </div>
  );
}
