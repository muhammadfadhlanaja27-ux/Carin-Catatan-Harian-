import React, { useState, useEffect } from 'react';
import GoogleCalendarModal from '../GoogleCalendarModal';

export default function AppLayout({
  children,
  currentRoute = 'dashboard',
  onNavigate,
  toastMessage,
  onOpenQuickAdd,
  onOpenCreateTask,
}) {
  const [isFabOpen, setIsFabOpen] = useState(false);
  const [isGoogleModalOpen, setIsGoogleModalOpen] = useState(false);
  const [googleStatus, setGoogleStatus] = useState(null);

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

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsFabOpen(false);
      }
    };
    if (isFabOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFabOpen]);

  const handleAddJournal = () => {
    setIsFabOpen(false);
    if (onOpenQuickAdd) onOpenQuickAdd();
  };

  const handleAddTask = () => {
    setIsFabOpen(false);
    if (onOpenCreateTask) onOpenCreateTask();
  };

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

        <div className="flex flex-col gap-gutter-sm">
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-lg py-3 rounded-full font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change shadow-sm"
          >
            <span className="material-symbols-outlined text-title-md">add</span>
            <span>Catat Jurnal</span>
          </button>
          <button
            type="button"
            onClick={onOpenCreateTask}
            className="inline-flex items-center justify-center gap-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface px-gutter-lg py-2.5 rounded-full font-label text-label-md hover:bg-light-surface-container-low transition-colors duration-state-change shadow-sm"
          >
            <span className="material-symbols-outlined text-title-md">task_alt</span>
            <span>Tambah Tugas</span>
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
              <GoogleCalendarStatusButton onClick={() => setIsGoogleModalOpen(true)} />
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

      {/* Backdrop for FAB Menu */}
      {isFabOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] transition-opacity duration-state-change lg:hidden"
          onClick={() => setIsFabOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile Bottom Navigation Pill */}
      <div className="fixed bottom-4 left-4 right-20 z-30 pointer-events-none lg:hidden">
        <nav
          aria-label="Navigasi bawah"
          className="pointer-events-auto max-w-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-full px-3 py-2 shadow-md flex items-center justify-around"
        >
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
      </div>

      {/* Floating Action Button & Speed Dial Menu Container */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end lg:hidden">
        {isFabOpen && (
          <div
            role="menu"
            aria-orientation="vertical"
            aria-label="Menu tambah aksi"
            className="mb-3 flex flex-col items-end gap-2.5 animate-in fade-in slide-in-from-bottom-2 duration-150"
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleAddJournal}
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface shadow-md hover:bg-light-surface-container-low transition-colors duration-state-change text-right group whitespace-nowrap active:scale-95"
            >
              <span className="font-label text-label-md">Tambah Jurnal</span>
              <span className="w-8 h-8 rounded-full bg-light-surface-container flex items-center justify-center text-light-primary group-hover:bg-light-primary group-hover:text-light-on-primary transition-colors">
                <span className="material-symbols-outlined text-title-md">edit_note</span>
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={handleAddTask}
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface shadow-md hover:bg-light-surface-container-low transition-colors duration-state-change text-right group whitespace-nowrap active:scale-95"
            >
              <span className="font-label text-label-md">Tambah Tugas</span>
              <span className="w-8 h-8 rounded-full bg-light-surface-container flex items-center justify-center text-light-primary group-hover:bg-light-primary group-hover:text-light-on-primary transition-colors">
                <span className="material-symbols-outlined text-title-md">task_alt</span>
              </span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setIsFabOpen((prev) => !prev)}
          aria-label={isFabOpen ? 'Tutup menu aksi' : 'Buka menu tambah aksi'}
          aria-haspopup="menu"
          aria-expanded={isFabOpen}
          className="w-14 h-14 rounded-full bg-light-primary text-light-on-primary shadow-lg flex items-center justify-center hover:bg-light-primary-container transition-all duration-state-change hover:scale-105 active:scale-95"
        >
          <span
            className={`material-symbols-outlined text-headline-lg transition-transform duration-surface-enter ${
              isFabOpen ? 'rotate-45' : ''
            }`}
          >
            add
          </span>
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

      <GoogleCalendarModal
        isOpen={isGoogleModalOpen}
        onClose={() => setIsGoogleModalOpen(false)}
        onConnected={(connected) => {
          // Optional: refresh task list if on tasks page
        }}
      />
    </div>
  );
}

// Google Calendar Status Button Component
function GoogleCalendarStatusButton({ onClick }) {
  // This is a simplified version - in production you'd fetch the actual status
  return (
    <button
      type="button"
      onClick={onClick}
      className="p-1.5 rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors"
      aria-label="Kelola Google Calendar"
    >
      <span className="material-symbols-outlined text-title-md">calendar_month</span>
    </button>
  );
}
