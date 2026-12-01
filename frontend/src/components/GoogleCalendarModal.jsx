import React, { useState, useEffect } from 'react';
import { fetchGoogleCalendarStatus, fetchGoogleAuthUrl, disconnectGoogleCalendar, syncAllToGoogleCalendar } from '../services/api';

export default function GoogleCalendarModal({ isOpen, onClose, onConnected }) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const data = await fetchGoogleCalendarStatus();
      setStatus(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadStatus();
    }
  }, [isOpen]);

  const handleConnect = async () => {
    try {
      setLoading(true);
      const { auth_url } = await fetchGoogleAuthUrl();
      window.location.href = auth_url;
    } catch (err) {
      setError(err.message || 'Gagal membuka halaman otorisasi');
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!window.confirm('Putuskan koneksi Google Calendar? Event tugas yang sudah tersinkron akan tetap ada di Google Calendar, tetapi tidak akan diperbarui lagi.')) {
      return;
    }
    try {
      setLoading(true);
      await disconnectGoogleCalendar();
      setStatus({ connected: false });
      if (onConnected) onConnected(false);
    } catch (err) {
      setError(err.message || 'Gagal memutus koneksi');
    } finally {
      setLoading(false);
    }
  };

  const handleSyncAll = async () => {
    try {
      setSyncing(true);
      const result = await syncAllToGoogleCalendar();
      if (onConnected) onConnected(true);
      alert(`Sinkronisasi selesai: ${result.success} tugas berhasil, ${result.failed} gagal.`);
    } catch (err) {
      alert('Gagal sinkronisasi: ' + err.message);
    } finally {
      setSyncing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-light-surface rounded-xl max-w-md w-full p-gutter-lg border border-light-outline-variant shadow-2xl flex flex-col gap-gutter-md animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between pb-2 border-b border-light-outline-variant/60">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">Google Calendar</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">Sinkronkan tugas ke Google Calendar</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-light-surface-container-low text-light-on-surface-variant"
          >
            <span className="material-symbols-outlined text-title-md">close</span>
          </button>
        </header>

        {error && (
          <div className="bg-light-error-container text-light-on-error-container px-3 py-2 rounded-md text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center py-4 text-light-on-surface-variant animate-pulse">
            Memuat status...
          </div>
        ) : status?.connected ? (
          <div className="flex flex-col gap-3">
            <div className="bg-light-success-container text-light-on-success-container px-3 py-2 rounded-md flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-title-md">calendar_month</span>
                <span className="font-label text-label-md">Terhubung ke Google Calendar</span>
              </div>
              <span className="text-xs font-medium bg-light-success text-light-on-success px-2 py-1 rounded-full">
                {status.email}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleSyncAll}
                disabled={syncing}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-title-md">sync</span>
                <span>{syncing ? 'Menyinkronkan...' : 'Sinkronkan Semua Tugas'}</span>
              </button>

              <button
                type="button"
                onClick={handleDisconnect}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low transition-colors"
              >
                <span className="material-symbols-outlined text-title-md">unlink</span>
                <span>Putuskan Koneksi</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center py-4">
            <span className="material-symbols-outlined text-headline-lg text-light-on-surface-variant">calendar_month</span>
            <h3 className="font-headline text-title-md text-light-on-surface mt-2">Belum Terhubung</h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Hubungkan akun Google untuk sinkronkan tugas ke Google Calendar secara otomatis.
            </p>
            <button
              type="button"
              onClick={handleConnect}
              disabled={loading}
              className="mt-4 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-title-md">account_circle</span>
              <span>Hubungkan Google Calendar</span>
            </button>
          </div>
        )}

        <footer className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low transition-colors"
          >
            Selesai
          </button>
        </footer>
      </div>
    </div>
  );
}