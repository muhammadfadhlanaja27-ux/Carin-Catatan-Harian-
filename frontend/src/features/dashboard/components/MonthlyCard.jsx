import React from 'react';
import { getExportUrl } from '../../../services/api';

export default function MonthlyCard({ recap }) {
  const activeDays = recap?.active_days || 0;
  const journalCount = recap?.journal_count || 0;
  const attachmentsCount = recap?.attachments_count || 0;
  const estimatedWorkDays = 21;
  const percent = Math.min(100, Math.round((activeDays / estimatedWorkDays) * 100));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
      {/* Primary Banner */}
      <article className="lg:col-span-7 relative overflow-hidden rounded-xl bg-light-primary text-light-on-primary p-gutter-lg flex flex-col justify-between gap-gutter-lg min-h-44">
        <div className="relative z-10 flex items-start justify-between gap-sm">
          <div className="min-w-0">
            <p className="font-label text-label-md text-light-on-primary-container">
              Rekap Bulan {recap?.label || 'Bulan Ini'}
            </p>
            <p className="font-headline text-headline-lg text-light-on-primary mt-1 tabular-nums">
              {activeDays} / {estimatedWorkDays} hari kerja
            </p>
          </div>
          <a
            href={getExportUrl('monthly', recap?.start_date)}
            download
            className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low transition-colors duration-state-change shadow-sm"
          >
            <span className="material-symbols-outlined text-title-md">download</span>
            <span>Export Excel</span>
          </a>
        </div>

        <div className="relative z-10 flex flex-col gap-gutter-sm">
          <p className="font-body text-body-sm text-light-on-primary-container">
            {percent}% kehadiran jurnal tercatat · {journalCount} entri aktivitas
          </p>
          <div className="h-1.5 rounded-full bg-light-primary-container overflow-hidden">
            <div
              className="h-full bg-light-on-primary rounded-full transition-all duration-300"
              style={{ width: `${percent}%` }}
            ></div>
          </div>
        </div>
      </article>

      {/* Summary Highlight Card */}
      <article className="lg:col-span-5 bg-light-surface-container-low border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md">
        <header>
          <h3 className="font-headline text-title-md text-light-on-secondary-container">Siap Laporan PKL</h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">Format .xlsx standar rekapan</p>
        </header>
        <p className="font-body text-body-sm text-light-on-surface">
          Gunakan tombol Export Excel untuk mengunduh rekap bulanan yang sudah dikelompokkan dan memuat ringkasan kendala &amp; solusi.
        </p>
      </article>
    </div>
  );
}
