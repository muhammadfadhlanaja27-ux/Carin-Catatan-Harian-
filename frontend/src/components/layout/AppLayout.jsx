import React from 'react';

export default function AppLayout({ children, currentRoute = 'dashboard', onNavigate, toastMessage, onOpenQuickAdd }) {
  const todayWib = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta'
  }).format(new Date());

  const isDashboard = currentRoute === 'dashboard';
  const isJurnalTugas = currentRoute === 'jurnal-tugas';
  const isKalender = currentRoute === 'kalender';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface">
      {/* Desktop Sidebar Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:justify-between lg:w-64 lg:shrink-0 min-h-screen bg-light-surface-container-lowest border-r border-light-outline-variant p-gutter-lg sticky top-0 h-screen">
        <div className="flex flex-col gap-gutter-xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-note text-note-hand text-light-secondary">Langkah kecil, hasil besar</p>
              <h2 className="font-headline text-headline-md text-light-on-surface">Carin</h2>
            </div>
          </div>
          <nav aria-label="Navigasi utama desktop" className="flex flex-col gap-gutter-xs">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className={`flex items-center gap-3 px-gutter-md py-3 rounded-full font-label text-label-lg transition-colors duration-state-change text-left ${
                isDashboard
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              <span
                className="material-symbols-outlined"
                style={{ fontVariationSettings: isDashboard ? "'FILL' 1" : undefined }}
              >
                home
              </span>
              <span>Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('kalender')}
              className={`flex items-center gap-3 px-gutter-md py-3 rounded-full font-label text-label-lg transition-colors duration-state-change text-left ${
                isKalender
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              <span
                className="material-symbols-outlined"
                style={{ fontVariationSettings: isKalender ? "'FILL' 1" : undefined }}
              >
                calendar_month
              </span>
              <span>Kalender</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('jurnal-tugas')}
              className={`flex items-center gap-3 px-gutter-md py-3 rounded-full font-label text-label-lg transition-colors duration-state-change text-left ${
                isJurnalTugas
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              <span
                className="material-symbols-outlined"
                style={{ fontVariationSettings: isJurnalTugas ? "'FILL' 1" : undefined }}
              >
                assignment
              </span>
              <span>Jurnal &amp; Tugas</span>
            </button>
          </nav>
        </div>

        <div className="flex flex-col gap-gutter-md">
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-lg py-3 rounded-full font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change shadow-sm"
          >
            <span className="material-symbols-outlined text-title-md">add</span>
            <span>Catat Jurnal</span>
          </button>
          <div className="flex items-center gap-3 pt-gutter-md border-t border-light-outline-variant">
            <div className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-bold text-sm">
              PKL
            </div>
            <div className="min-w-0">
              <p className="font-headline text-label-lg text-light-on-surface truncate">Peserta PKL</p>
              <p className="font-body text-body-sm text-light-on-surface-variant truncate">Jurnal Harian &amp; Tugas</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Header */}
        <header className="sticky top-0 z-20 bg-light-surface px-page-margin pt-gutter-md pb-gutter-sm lg:px-gutter-xl lg:pt-gutter-lg border-b border-light-outline-variant/40 lg:border-none">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-gutter-md">
            <div className="flex flex-col">
              <span className="font-note text-note-hand text-light-secondary lg:hidden">Langkah kecil, hasil besar</span>
              <span className="font-body text-body-sm text-light-on-surface-variant hidden lg:inline">{todayWib}</span>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <span className="text-xs px-2.5 py-1 rounded-full bg-light-surface-container border border-light-outline-variant font-label text-light-on-surface-variant">
                WIB (Asia/Jakarta)
              </span>
            </div>
          </div>
        </header>

        {/* Content Container */}
        <main className="flex-1 px-page-margin pb-28 lg:px-gutter-xl lg:pb-gutter-xl">
          <div className="max-w-5xl mx-auto flex flex-col gap-gutter-lg">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Pill + Floating (+) Action Button */}
      <div className="fixed bottom-4 inset-x-0 px-page-margin z-30 flex items-center justify-between gap-3 pointer-events-none lg:hidden">
        <nav aria-label="Navigasi bawah" className="pointer-events-auto flex-1 max-w-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-full px-3 py-2 shadow-md flex items-center justify-around">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            aria-label="Dashboard"
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-state-change ${
              isDashboard ? 'bg-light-surface-container-low text-light-primary' : 'text-light-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined" style={{ fontVariationSettings: isDashboard ? "'FILL' 1" : undefined }}>
              home
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('kalender')}
            aria-label="Kalender"
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-state-change ${
              isKalender ? 'bg-light-surface-container-low text-light-primary' : 'text-light-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined" style={{ fontVariationSettings: isKalender ? "'FILL' 1" : undefined }}>
              calendar_month
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('jurnal-tugas')}
            aria-label="Jurnal dan Tugas"
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-state-change ${
              isJurnalTugas ? 'bg-light-surface-container-low text-light-primary' : 'text-light-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined" style={{ fontVariationSettings: isJurnalTugas ? "'FILL' 1" : undefined }}>
              assignment
            </span>
          </button>
        </nav>
        <button
          type="button"
          onClick={onOpenQuickAdd}
          aria-label="Tambah jurnal harian"
          className="pointer-events-auto w-14 h-14 rounded-full bg-light-primary text-light-on-primary shadow-lg flex items-center justify-center hover:bg-light-primary-container transition-transform duration-state-change hover:scale-105 active:scale-95"
        >
          <span className="material-symbols-outlined text-headline-lg">add</span>
        </button>
      </div>

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-6 right-6 z-50 bg-light-primary text-light-on-primary px-gutter-md py-3 rounded-full shadow-lg font-label text-label-md flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-title-md">check_circle</span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
