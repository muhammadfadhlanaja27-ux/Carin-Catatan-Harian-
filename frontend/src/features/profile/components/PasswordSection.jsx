import React, { useState } from 'react';
import { setPassword } from '../../../services/api';

const inputClass =
  'w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0';

export default function PasswordSection({ user, showToast }) {
  const [hasPassword, setHasPassword] = useState(Boolean(user?.password_set));
  const [editing, setEditing] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPasswordValue] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const resetForm = () => {
    setCurrentPassword('');
    setPasswordValue('');
    setPasswordConfirmation('');
    setError('');
  };

  const toggleForm = () => {
    setEditing((open) => !open);
    resetForm();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await setPassword({ currentPassword: hasPassword ? currentPassword : undefined, password, passwordConfirmation });
      showToast('Password berhasil disimpan.');
      setHasPassword(true);
      setEditing(false);
      resetForm();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md" aria-labelledby="password-title">
      <div className="flex items-start justify-between gap-gutter-md">
        <div>
          <h2 id="password-title" className="font-headline text-title-md text-light-on-surface">Password</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Login email+password sebagai pelengkap Google.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`px-3 py-1 rounded-full font-label text-label-sm whitespace-nowrap ${
            hasPassword
              ? 'bg-light-success-container text-light-on-success-container'
              : 'bg-light-surface-container-low text-light-on-surface-variant'
          }`}>
            {hasPassword ? 'Sudah diset' : 'Belum diset'}
          </span>
          <button
            type="button"
            onClick={toggleForm}
            className="px-4 py-2 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low transition-colors"
          >
            {editing ? 'Batal' : hasPassword ? 'Ubah password' : 'Buat password'}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="bg-light-error-container text-light-on-error-container px-3 py-2 rounded-lg font-body text-body-sm">
          {error}
        </div>
      )}

      {editing && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 border-t border-light-outline-variant pt-gutter-md">
          {hasPassword && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Password saat ini</span>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={inputClass}
              />
            </label>
          )}
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Password baru (min. 8 karakter)</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPasswordValue(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Ulangi password baru</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={passwordConfirmation}
              onChange={(e) => setPasswordConfirmation(e.target.value)}
              className={inputClass}
            />
          </label>
          <div>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan password'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
