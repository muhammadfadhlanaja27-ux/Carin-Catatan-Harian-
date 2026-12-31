import React, { useState } from 'react';
import { exportData } from '../../../services/api';

export default function ExportSection({ showToast }) {
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportData();
      showToast('Ekspor data berhasil diunduh.');
    } catch (err) {
      showToast(err.message || 'Gagal mengekspor data.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md" aria-labelledby="export-title">
      <div className="flex items-start justify-between gap-gutter-md">
        <div>
          <h2 id="export-title" className="font-headline text-title-md text-light-on-surface">Ekspor Data</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Unduh seluruh data Anda — jurnal, tugas, tag, dan lampiran — dalam satu berkas ZIP.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors disabled:opacity-50 shrink-0"
        >
          {exporting ? 'Menyiapkan...' : 'Unduh ZIP'}
        </button>
      </div>
    </section>
  );
}
