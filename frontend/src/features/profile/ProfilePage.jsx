import React, { useState, useEffect } from 'react';
import ModalShell from '../../components/motion/ModalShell';
import GoogleCalendarSection from './components/GoogleCalendarSection';
import NotificationSection from './components/NotificationSection';
import PasswordSection from './components/PasswordSection';
import ExportSection from './components/ExportSection';
import { deleteAccount } from '../../services/api';

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'C';
}

export default function ProfilePage({ user, google, onGoogleChange, onLogout, showToast }) {
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'system');

  const applyTheme = (value) => {
    localStorage.setItem('theme', value);
    setTheme(value);
    const dark =
      value === 'dark' || (value === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  };

  // 'Ikut sistem': dengarkan perubahan preferensi OS selama halaman terbuka.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if ((localStorage.getItem('theme') || 'system') === 'system') applyTheme('system');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteEmail, setDeleteEmail] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await onLogout();
    } catch (err) {
      showToast(err.message || 'Gagal keluar. Silakan coba lagi.');
    } finally {
      setLoggingOut(false);
      setConfirmLogoutOpen(false);
    }
  };

  const emailMatch = deleteEmail === (user?.email || '');

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await deleteAccount(user.email);
      showToast('Akun dan seluruh data berhasil dihapus.');
      // Sesudah dihapus, sesi mati di server — App kembali ke halaman login.
      window.dispatchEvent(new CustomEvent('carin:unauthorized'));
    } catch (err) {
      showToast(err.message || 'Gagal menghapus akun. Silakan coba lagi.');
    } finally {
      setDeleting(false);
      setConfirmDeleteOpen(false);
      setDeleteEmail('');
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Profil &amp; Pengaturan</h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Informasi akun Google dan status integrasi Calendar.
        </p>
      </header>

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col sm:flex-row sm:items-center gap-gutter-md">
        {user?.avatar_url ? (
          <img
            src={user.avatar_url}
            alt={`Foto profil ${user.name}`}
            className="w-16 h-16 rounded-full object-cover border border-light-outline-variant shrink-0"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-16 h-16 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-headline-md shrink-0">
            {getInitials(user?.name)}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h2 className="font-headline text-headline-md text-light-on-surface truncate">{user?.name || 'Pengguna Carin'}</h2>
          <p className="font-body text-body-md text-light-on-surface-variant truncate">{user?.email || '-'}</p>
          <span className="inline-flex mt-2 px-3 py-1 rounded-full bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm">
            Akun Google
          </span>
        </div>
      </section>

      <GoogleCalendarSection google={google} onGoogleChange={onGoogleChange} showToast={showToast} />

      <NotificationSection showToast={showToast} />

      <PasswordSection user={user} showToast={showToast} />

      <ExportSection showToast={showToast} />

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-title-md text-light-on-surface">Akun</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Keluar dari sesi Carin di perangkat ini. Token Google Calendar tetap tersimpan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmLogoutOpen(true)}
          className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-error-container hover:text-light-on-error-container transition-colors"
        >
          <span className="material-symbols-outlined text-title-md">logout</span>
          <span>Logout</span>
        </button>
      </section>

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-title-md text-light-on-surface">Tampilan</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Tema aplikasi tersimpan di perangkat ini.
          </p>
        </div>
        <label className="shrink-0 flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">Tema</span>
          <select
            value={theme}
            onChange={(event) => applyTheme(event.target.value)}
            className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
          >
            <option value="light">Terang</option>
            <option value="dark">Gelap</option>
            <option value="system">Ikut sistem</option>
          </select>
        </label>
      </section>

      <section className="bg-light-surface-container-lowest border border-light-error-container rounded-xl p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-title-md text-light-on-error-container">Hapus akun</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Menghapus akun beserta seluruh jurnal, tugas, dan lampiran secara permanen.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmDeleteOpen(true)}
          className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-light-error text-light-on-error font-label text-label-md hover:opacity-90 transition-opacity"
        >
          <span className="material-symbols-outlined text-title-md">delete_forever</span>
          <span>Hapus akun permanen</span>
        </button>
      </section>

      <ModalShell
        isOpen={confirmLogoutOpen}
        onClose={() => setConfirmLogoutOpen(false)}
        className="max-w-md"
        labelledBy="logout-title"
      >
        <h2 id="logout-title" className="font-headline text-headline-md text-light-on-surface">Keluar dari Carin?</h2>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Anda dapat masuk kembali kapan saja menggunakan akun Google yang sama.
        </p>
        <div className="flex justify-end gap-gutter-sm pt-gutter-sm">
          <button
            type="button"
            onClick={() => setConfirmLogoutOpen(false)}
            className="px-4 py-2 rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors disabled:opacity-50"
          >
            {loggingOut ? 'Keluar...' : 'Ya, Keluar'}
          </button>
        </div>
      </ModalShell>

      <ModalShell
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        className="max-w-md"
        labelledBy="delete-account-title"
      >
        <h2 id="delete-account-title" className="font-headline text-headline-md text-light-on-surface">
          Hapus akun permanen?
        </h2>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Tindakan ini <strong className="text-light-on-error-container">permanen dan tidak bisa dibatalkan</strong>.
          Seluruh jurnal, tugas, dan lampiran Anda akan ikut terhapus.
        </p>
        <label className="flex flex-col gap-1 pt-gutter-sm">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Ketik email Anda untuk mengonfirmasi
          </span>
          <input
            type="email"
            value={deleteEmail}
            onChange={(event) => setDeleteEmail(event.target.value)}
            placeholder={user?.email || ''}
            autoComplete="off"
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-error focus:ring-0"
          />
        </label>
        <div className="flex justify-end gap-gutter-sm pt-gutter-sm">
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(false)}
            className="px-4 py-2 rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleDeleteAccount}
            disabled={!emailMatch || deleting}
            className="px-4 py-2 rounded-full bg-light-error text-light-on-error font-label text-label-md hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {deleting ? 'Menghapus...' : 'Hapus Permanen'}
          </button>
        </div>
      </ModalShell>
    </div>
  );
}
