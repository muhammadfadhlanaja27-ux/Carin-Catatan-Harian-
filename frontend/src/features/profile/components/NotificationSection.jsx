import React, { useEffect, useState } from 'react';
import {
  fetchNotificationPreferences,
  updateNotificationPreferences,
} from '../../../services/api';
import {
  getActiveSubscription,
  getPushPermission,
  isPushSupported,
  isSecurePushContext,
  sendTestNotification,
  subscribeToPush,
  unsubscribeFromPush,
} from '../../../services/push';

function ToggleSwitch({ checked, onChange, disabled = false, labelId }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelId}
      disabled={disabled}
      onClick={onChange}
      className={`relative w-11 h-6 shrink-0 rounded-full transition-colors duration-state-change disabled:opacity-50 ${
        checked ? 'bg-light-primary' : 'bg-light-outline-variant'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-state-change ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

export default function NotificationSection({ showToast }) {
  const [preferences, setPreferences] = useState(null);
  const [permission, setPermission] = useState('default');
  const [subscribed, setSubscribed] = useState(false);
  const [journalTime, setJournalTime] = useState('17:00');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const supported = isPushSupported();
  const secure = isSecurePushContext();

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await fetchNotificationPreferences();
        if (!active) return;
        setPreferences(data);
        setJournalTime(data.journal_reminder_time || '17:00');
        setPermission(getPushPermission());

        if (isPushSupported()) {
          try {
            const subscription = await getActiveSubscription();
            if (active) setSubscribed(Boolean(subscription));
          } catch {
            // biarkan status subscribe false bila SW belum siap
          }
        }
      } catch (err) {
        if (active) setError(err.message || 'Gagal memuat preferensi notifikasi.');
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, []);

  const handleTogglePush = async () => {
    setBusy(true);
    setError('');
    try {
      if (subscribed) {
        await unsubscribeFromPush();
        setSubscribed(false);
        showToast('Notifikasi berhasil dinonaktifkan.');
      } else {
        await subscribeToPush();
        setSubscribed(true);
        setPermission(getPushPermission());
        showToast('Notifikasi berhasil diaktifkan.');
      }
    } catch (err) {
      setError(err.message || 'Gagal mengubah status notifikasi.');
      setPermission(getPushPermission());
    } finally {
      setBusy(false);
    }
  };

  const savePreferences = async (patch, successMessage = 'Preferensi notifikasi disimpan.') => {
    setBusy(true);
    setError('');
    try {
      const updated = await updateNotificationPreferences(patch);
      setPreferences(updated);
      if (patch.journal_reminder_time) {
        setJournalTime(updated.journal_reminder_time);
      }
      showToast(successMessage);
    } catch (err) {
      setError(err.message || 'Gagal memperbarui preferensi notifikasi.');
    } finally {
      setBusy(false);
    }
  };

  const handleJournalTimeBlur = () => {
    if (preferences && journalTime && journalTime !== preferences.journal_reminder_time) {
      savePreferences({ journal_reminder_time: journalTime }, 'Jam pengingat jurnal disimpan.');
    }
  };

  const handleTestNotification = async () => {
    setBusy(true);
    setError('');
    try {
      await sendTestNotification();
      showToast('Notifikasi uji berhasil dikirim.');
    } catch (err) {
      setError(err.message || 'Gagal mengirim notifikasi uji.');
    } finally {
      setBusy(false);
    }
  };

  const permissionLabel = {
    granted: 'Izin diberikan',
    denied: 'Izin ditolak',
    default: 'Belum diizinkan',
    unsupported: 'Tidak didukung',
  }[permission] || 'Belum diizinkan';

  const statusBadge = !supported
    ? { text: 'Tidak didukung', className: 'bg-light-error-container text-light-on-error-container' }
    : permission === 'denied'
      ? { text: 'Izin ditolak', className: 'bg-light-error-container text-light-on-error-container' }
      : subscribed
        ? { text: 'Aktif', className: 'bg-light-success-container text-light-on-success-container' }
        : { text: 'Nonaktif', className: 'bg-light-surface-container text-light-on-surface-variant' };

  return (
    <section
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
      aria-labelledby="notification-title"
    >
      <div className="flex items-start justify-between gap-gutter-md">
        <div>
          <h2 id="notification-title" className="font-headline text-title-md text-light-on-surface">
            Notifikasi &amp; Pengingat
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Pengingat jurnal harian dan deadline tugas melalui Web Push.
          </p>
        </div>
        <span
          className={`px-3 py-1 rounded-full font-label text-label-sm whitespace-nowrap ${statusBadge.className}`}
        >
          {statusBadge.text}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-light-error-container text-light-on-error-container px-3 py-2 rounded-lg font-body text-body-sm"
        >
          {error}
        </div>
      )}

      {!supported && (
        <div
          role="alert"
          className="bg-light-error-container text-light-on-error-container px-3 py-2 rounded-lg font-body text-body-sm"
        >
          Browser ini tidak mendukung Web Push Notification. Gunakan Chrome, Edge, atau Firefox terbaru.
        </div>
      )}

      {supported && !secure && (
        <div
          role="alert"
          className="bg-light-error-container text-light-on-error-container px-3 py-2 rounded-lg font-body text-body-sm"
        >
          Web Push membutuhkan HTTPS atau localhost. Akses lewat IP LAN non-HTTPS tidak didukung.
        </div>
      )}

      {supported && permission === 'denied' && (
        <div
          role="alert"
          className="bg-light-error-container text-light-on-error-container px-3 py-2 rounded-lg font-body text-body-sm"
        >
          Izin notifikasi ditolak. Buka pengaturan situs di browser, izinkan notifikasi untuk Carin, lalu muat ulang halaman.
        </div>
      )}

      {loading ? (
        <p className="font-body text-body-sm text-light-on-surface-variant animate-pulse">
          Memuat preferensi notifikasi...
        </p>
      ) : preferences ? (
        <>
          {supported && (
            <div className="flex items-center justify-between gap-gutter-md bg-light-surface-container-low rounded-xl p-4">
              <div className="min-w-0">
                <h3
                  id="push-toggle-label"
                  className="font-headline text-label-lg text-light-on-surface"
                >
                  Web Push Notification
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {subscribed ? 'Terhubung pada perangkat ini' : `Status izin: ${permissionLabel}`}
                </p>
              </div>
              <ToggleSwitch
                checked={subscribed}
                onChange={handleTogglePush}
                disabled={busy || permission === 'denied' || !secure}
                labelId="push-toggle-label"
              />
            </div>
          )}

          <div className="flex flex-col divide-y divide-light-outline-variant/60 bg-light-surface-container-low rounded-xl px-4">
            <div className="flex items-center justify-between gap-gutter-md py-3.5">
              <div className="min-w-0">
                <label
                  id="journal-reminder-label"
                  htmlFor="journal-reminder-time"
                  className="font-headline text-label-lg text-light-on-surface"
                >
                  Pengingat Jurnal Harian
                </label>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Senin–Jumat, hanya jika jurnal hari ini belum dicatat.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <input
                  id="journal-reminder-time"
                  type="time"
                  value={journalTime}
                  onChange={(event) => setJournalTime(event.target.value)}
                  onBlur={handleJournalTimeBlur}
                  disabled={busy}
                  aria-label="Jam pengingat jurnal WIB"
                  className="rounded-lg border border-light-outline-variant bg-white px-2 py-1.5 font-body text-body-sm text-light-on-surface tabular-nums disabled:opacity-50"
                />
                <ToggleSwitch
                  checked={preferences.journal_reminder_enabled}
                  onChange={() =>
                    savePreferences({
                      journal_reminder_enabled: !preferences.journal_reminder_enabled,
                    })
                  }
                  disabled={busy}
                  labelId="journal-reminder-label"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-gutter-md py-3.5">
              <div className="min-w-0">
                <label
                  id="deadline-h1-label"
                  className="font-headline text-label-lg text-light-on-surface"
                >
                  Pengingat Deadline H-1
                </label>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                 24 jam sebelum tenggat tugas.
                </p>
              </div>
              <ToggleSwitch
                checked={preferences.deadline_h1_enabled}
                onChange={() =>
                  savePreferences({
                    deadline_h1_enabled: !preferences.deadline_h1_enabled,
                  })
                }
                disabled={busy}
                labelId="deadline-h1-label"
              />
            </div>

            <div className="flex items-center justify-between gap-gutter-md py-3.5">
              <div className="min-w-0">
                <label
                  id="deadline-h2-label"
                  className="font-headline text-label-lg text-light-on-surface"
                >
                  Pengingat Deadline 2 Jam
                </label>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Dua jam sebelum tenggat tugas.
                </p>
              </div>
              <ToggleSwitch
                checked={preferences.deadline_h2_enabled}
                onChange={() =>
                  savePreferences({
                    deadline_h2_enabled: !preferences.deadline_h2_enabled,
                  })
                }
                disabled={busy}
                labelId="deadline-h2-label"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleTestNotification}
            disabled={busy || !subscribed}
            className="self-start inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-title-md">notifications_active</span>
            <span>{busy ? 'Memproses...' : 'Uji Coba Notifikasi'}</span>
          </button>
        </>
      ) : (
        <p className="font-body text-body-sm text-light-on-error-container">
          Preferensi notifikasi gagal dimuat. Coba lagi nanti.
        </p>
      )}
    </section>
  );
}
