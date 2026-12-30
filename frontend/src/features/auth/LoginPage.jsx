import React, { useState } from 'react';
import { m, useReducedMotion } from 'motion/react';
import GoogleIcon from '../../components/ui/GoogleIcon';
import { fetchGoogleLoginUrl, loginPassword, register } from '../../services/api';

export default function LoginPage({ errorMessage = '' }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const reduceMotion = useReducedMotion();

  const handleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const authUrl = await fetchGoogleLoginUrl();
      window.location.href = authUrl;
    } catch (err) {
      setError(err.message || 'Gagal memulai login Google.');
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (mode === 'register') {
        await register({ name, email, password, passwordConfirmation });
      } else {
        await loginPassword({ email, password });
      }
      window.location.reload();
    } catch (err) {
      setError(err.message || (mode === 'register' ? 'Gagal mendaftar.' : 'Gagal masuk.'));
      setSubmitting(false);
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setError('');
  };

  return (
    <main className="min-h-screen bg-light-surface flex flex-col items-center justify-center px-page-margin py-gutter-xl">
      <m.section
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.2, 0, 0, 1] }}
        className="w-full max-w-[420px] bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-gutter-xl shadow-sm flex flex-col gap-gutter-lg"
        aria-labelledby="login-title"
      >
        <div className="flex flex-col items-center text-center gap-gutter-sm">
          <div className="w-14 h-14 rounded-2xl bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm">
            <span className="material-symbols-outlined text-headline-lg">edit_note</span>
          </div>
          <div>
            <p className="font-note text-note-hand text-light-secondary">Langkah kecil, hasil besar</p>
            <h1 id="login-title" className="font-headline text-headline-lg text-light-on-surface">
              {mode === 'register' ? 'Daftar ke Carin' : 'Masuk ke Carin'}
            </h1>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Catat jurnal harian, pantau tugas, dan kelola jadwal PKL dalam satu tempat.
          </p>
        </div>

        {(error || errorMessage) && (
          <div role="alert" className="bg-light-error-container text-light-on-error-container px-4 py-3 rounded-xl font-body text-body-sm">
            {error || errorMessage}
          </div>
        )}

        <button
          type="button"
          onClick={handleLogin}
          disabled={loading}
          className="inline-flex items-center justify-center gap-3 w-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface px-5 py-3.5 rounded-full font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change disabled:opacity-60"
        >
          <GoogleIcon />
          <span>{loading ? 'Membuka Google...' : 'Masuk dengan Google'}</span>
        </button>

        <div className="flex items-center gap-3" aria-hidden="true">
          <span className="flex-1 h-px bg-light-outline-variant" />
          <span className="font-label text-label-sm text-light-on-surface-variant">atau</span>
          <span className="flex-1 h-px bg-light-outline-variant" />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {mode === 'register' && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Nama</span>
              <input
                type="text"
                required
                maxLength={100}
                autoComplete="name"
                placeholder="Nama lengkap"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
              />
            </label>
          )}
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Password</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
            />
          </label>
          {mode === 'register' && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Ulangi Password</span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Ulangi password"
                value={passwordConfirmation}
                onChange={(e) => setPasswordConfirmation(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
              />
            </label>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-light-primary text-light-on-primary px-5 py-3 rounded-full font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change disabled:opacity-60"
          >
            {submitting
              ? (mode === 'register' ? 'Mendaftar...' : 'Masuk...')
              : (mode === 'register' ? 'Daftar' : 'Masuk')}
          </button>
        </form>

        <p className="font-body text-body-sm text-light-on-surface-variant text-center">
          {mode === 'register' ? (
            <>
              Sudah punya akun?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-label text-label-sm text-light-primary hover:underline"
              >
                Masuk
              </button>
            </>
          ) : (
            <>
              Belum punya akun?{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="font-label text-label-sm text-light-primary hover:underline"
              >
                Daftar
              </button>
            </>
          )}
        </p>

        <p className="font-body text-body-sm text-light-on-surface-variant text-center">
          Login sekaligus mengaktifkan sinkronisasi Google Calendar. Data jurnal dan tugas terikat pada akun Google Anda.
        </p>
      </m.section>

      <nav aria-label="Tautan hukum" className="w-full max-w-[420px] mt-gutter-md flex items-center justify-center gap-gutter-md">
        <a href="/privacy" className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary underline-offset-4 hover:underline transition-colors duration-state-change">
          Kebijakan Privasi
        </a>
        <span aria-hidden="true" className="w-1 h-1 rounded-full bg-light-outline-variant" />
        <a href="/terms" className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary underline-offset-4 hover:underline transition-colors duration-state-change">
          Syarat &amp; Ketentuan
        </a>
      </nav>
    </main>
  );
}
