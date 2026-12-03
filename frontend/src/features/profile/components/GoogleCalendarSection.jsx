import React, { useState } from 'react';
import ModalShell from '../../../components/motion/ModalShell';
import {
  disconnectGoogleCalendar,
  fetchGoogleLoginUrl,
  syncAllToGoogleCalendar,
} from '../../../services/api';

export default function GoogleCalendarSection({ google, onGoogleChange, showToast }) {
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState('');

  const connected = Boolean(google?.connected);

  const handleReconnect = async () => {
    try {
      const authUrl = await fetchGoogleLoginUrl();
      window.location.href = authUrl;
    } catch (err) {
      setError(err.message || 'Gagal membuka halaman otorisasi Google.');
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    setError('');
    try {
      const result = await syncAllToGoogleCalendar();
      showToast(`Sinkronisasi selesai: ${result.success} berhasil, ${result.failed} gagal.`);
    } catch (err) {
      setError(err.message || 'Gagal menyinkronkan tugas.');
    } finally {
      setSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setError('');
    try {
      await disconnectGoogleCalendar();
      onGoogleChange?.({ connected: false, email: null, calendar_id: null });
      setConfirmOpen(false);
      showToast('Koneksi Google Calendar berhasil diputus.');
    } catch (err) {
      setError(err.message || 'Gagal memutus koneksi Google Calendar.');
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md" aria-labelledby="google-calendar-title">
      <div className="flex items-start justify-between gap-gutter-md">
        <div>
          <h2 id="google-calendar-title" className="font-headline text-title-md text-light-on-surface">Google Calendar</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Sinkronisasi otomatis aktif setelah login Google.
          </p>
        </div>
        <span className={`px-3 py-1 rounded-full font-label text-label-sm whitespace-nowrap ${
          connected
            ? 'bg-light-success-container text-light-on-success-container'
            : 'bg-light-error-container text-light-on-error-container'
        }`}>
          {connected ? 'Terhubung' : 'Tidak terhubung'}
        </span>
      </div>

      {error && (
        <div role="alert" className="bg-light-error-container text-light-on-error-container px-3 py-2 rounded-lg font-body text-body-sm">
          {error}
        </div>
      )}

      {connected ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <div className="bg-light-surface-container-low rounded-lg px-4 py-3 min-w-0">
              <p className="font-label text-label-sm text-light-on-surface-variant">Akun Calendar</p>
              <p className="font-body text-body-sm text-light-on-surface truncate">{google?.email || '-'}</p>
            </div>
            <div className="bg-light-surface-container-low rounded-lg px-4 py-3 min-w-0">
              <p className="font-label text-label-sm text-light-on-surface-variant">Calendar ID</p>
              <p className="font-body text-body-sm text-light-on-surface truncate">{google?.calendar_id || 'primary'}</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-gutter-sm">
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-title-md">sync</span>
              <span>{syncing ? 'Menyinkronkan...' : 'Sinkronkan Semua Tugas'}</span>
            </button>
            <button
              type="button"
              onClick={handleReconnect}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low transition-colors"
            >
              <span className="material-symbols-outlined text-title-md">refresh</span>
              <span>Hubungkan Ulang</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-error-container hover:text-light-on-error-container transition-colors"
            >
              <span className="material-symbols-outlined text-title-md">unlink</span>
              <span>Putuskan</span>
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md bg-light-surface-container-low rounded-xl p-4">
          <div>
            <h3 className="font-headline text-label-lg text-light-on-surface">Koneksi Calendar terputus</h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Hubungkan ulang untuk mengaktifkan sinkronisasi tugas ke Google Calendar.
            </p>
          </div>
          <button
            type="button"
            onClick={handleReconnect}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors"
          >
            <span className="material-symbols-outlined text-title-md">link</span>
            <span>Hubungkan Ulang</span>
          </button>
        </div>
      )}

      <ModalShell
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        className="max-w-md"
        labelledBy="disconnect-calendar-title"
      >
        <h2 id="disconnect-calendar-title" className="font-headline text-headline-md text-light-on-surface">
          Putuskan Google Calendar?
        </h2>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Event tugas yang sudah tersinkron tetap ada di Google Calendar, tetapi tidak akan diperbarui lagi sampai Anda menghubungkan ulang.
        </p>
        <div className="flex justify-end gap-gutter-sm pt-gutter-sm">
          <button
            type="button"
            onClick={() => setConfirmOpen(false)}
            className="px-4 py-2 rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleDisconnect}
            disabled={disconnecting}
            className="px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors disabled:opacity-50"
          >
            {disconnecting ? 'Memutuskan...' : 'Ya, Putuskan'}
          </button>
        </div>
      </ModalShell>
    </section>
  );
}
