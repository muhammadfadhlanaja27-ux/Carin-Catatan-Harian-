import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import Toast from '../motion/Toast';
import { DURATION, EASE } from '../../lib/motion';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', icon: 'home' },
  { key: 'kalender', label: 'Kalender', icon: 'calendar_month' },
  { key: 'jurnal-tugas', label: 'Jurnal & Tugas', icon: 'assignment' },
  { key: 'profil', label: 'Profil', icon: 'person' },
];

export default function AppLayout({
  children,
  currentRoute = 'dashboard',
  onNavigate,
  toastMessage,
  onOpenQuickAdd,
  onOpenCreateTask,
  user,
}) {
  const [isFabOpen, setIsFabOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const desktopNavRef = useRef(null);
  const mobileNavRef = useRef(null);
  const [desktopIndicator, setDesktopIndicator] = useState({ top: 0, left: 0, width: 0, height: 0 });
  const [mobileIndicator, setMobileIndicator] = useState({ left: 0 });

  const [todayWib] = useState(() => new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(new Date()));

  const currentIndex = useMemo(() => NAV_ITEMS.findIndex((i) => i.key === currentRoute), [currentRoute]);

  useLayoutEffect(() => {
    const measure = () => {
      const desktopActive = desktopNavRef.current?.querySelector('[data-nav-active="true"]');
      if (desktopActive) {
        setDesktopIndicator({
          top: desktopActive.offsetTop,
          left: desktopActive.offsetLeft,
          width: desktopActive.offsetWidth,
          height: desktopActive.offsetHeight,
        });
      }

      const mobileActive = mobileNavRef.current?.querySelector('[data-nav-active="true"]');
      if (mobileActive) {
        setMobileIndicator({ left: mobileActive.offsetLeft + mobileActive.offsetWidth / 2 });
      }
    };

    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [currentRoute]);

  const handleAddJournal = () => {
    setIsFabOpen(false);
    if (onOpenQuickAdd) onOpenQuickAdd();
  };

  const handleAddTask = () => {
    setIsFabOpen(false);
    if (onOpenCreateTask) onOpenCreateTask();
  };

  const handleNavClick = (routeKey) => {
    setIsFabOpen(false);
    onNavigate(routeKey);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface">
      <aside className="hidden lg:flex lg:flex-col lg:justify-between lg:w-64 lg:shrink-0 min-h-screen bg-light-surface-container-lowest border-r border-light-outline-variant p-gutter-lg sticky top-0 h-screen">
        <div className="flex flex-col gap-gutter-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-gutter-sm">
              <img src="/pwa-192x192.png" alt="Logo Carin" className="w-10 h-10 rounded-xl object-cover shrink-0" />
              <div>
                <p className="font-note text-note-hand text-light-secondary">Langkah kecil, hasil besar</p>
                <h2 className="font-headline text-headline-md text-light-on-surface">Carin</h2>
              </div>
            </div>
          </div>
          <nav aria-label="Navigasi utama desktop" className="flex flex-col gap-gutter-xs">
            <div ref={desktopNavRef} className="relative flex flex-col gap-gutter-xs">
              {!reduceMotion && currentIndex >= 0 && desktopIndicator.width > 0 && (
                <m.div
                  key="desktop-indicator-bg"
                  className="absolute rounded-full bg-light-primary z-0"
                  initial={false}
                  animate={desktopIndicator}
                  transition={{ duration: DURATION.state, ease: EASE.enter }}
                />
              )}
              {NAV_ITEMS.map((item) => {
                const isActive = item.key === currentRoute;
                return (
                  <button
                    key={item.key}
                    type="button"
                    data-nav-active={isActive ? 'true' : 'false'}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleNavClick(item.key)}
                    className={`flex items-center gap-3 px-gutter-md py-3 rounded-full font-label text-label-lg transition-colors duration-state-change text-left w-full relative z-10 ${
                      isActive
                        ? `${reduceMotion || desktopIndicator.width === 0 ? 'bg-light-primary ' : ''}text-light-on-primary`
                        : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                    }`}
                  >
                    <span
                      className="material-symbols-outlined"
                      style={{ fontVariationSettings: isActive ? "'FILL' 1" : undefined }}
                    >
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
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
            <button
              type="button"
              onClick={() => onNavigate('profil')}
              className="flex items-center gap-3 pt-gutter-md border-t border-light-outline-variant text-left hover:opacity-80 transition-opacity"
            >
              {user?.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={`Foto profil ${user.name || 'pengguna'}`}
                  className="w-10 h-10 rounded-full object-cover border border-light-outline-variant"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-bold text-sm">
                  {(user?.name || 'C').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-headline text-label-lg text-light-on-surface truncate">{user?.name || 'Pengguna Carin'}</p>
                <p className="font-body text-body-sm text-light-on-surface-variant truncate">{user?.email || 'Akun Google'}</p>
              </div>
            </button>
          </div>
        </div>
        </aside>

        {/* Mobile Top Header */}
        <header className="sticky top-0 z-20 bg-light-surface px-page-margin pt-gutter-md pb-gutter-sm lg:px-gutter-xl lg:pt-gutter-lg border-b border-light-outline-variant/40 lg:border-none">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-gutter-md">
            <div className="flex flex-col">
              <div className="flex items-center gap-gutter-sm lg:hidden">
                <img src="/pwa-192x192.png" alt="Logo Carin" className="w-8 h-8 rounded-lg object-cover shrink-0" />
                <span className="font-note text-note-hand text-light-secondary">Langkah kecil, hasil besar</span>
              </div>
              <span className="font-body text-body-sm text-light-on-surface-variant hidden lg:inline">{todayWib}</span>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <span className="text-xs px-2.5 py-1 rounded-full bg-light-surface-container border border-light-outline-variant font-label text-light-on-surface-variant">
                WIB (Asia/Jakarta)
              </span>
              <button
                type="button"
                onClick={() => onNavigate('profil')}
                aria-label="Buka Profil"
                className="w-9 h-9 rounded-full overflow-hidden border border-light-outline-variant bg-light-surface-container-low flex items-center justify-center"
              >
                {user?.avatar_url ? (
                  <img src={user.avatar_url} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <span className="material-symbols-outlined text-title-md text-light-on-surface-variant">person</span>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          <main className="flex-1 px-page-margin pt-gutter-md pb-28 lg:px-gutter-xl lg:pt-gutter-lg lg:pb-gutter-xl">
            <AnimatePresence mode="wait">
              <m.div
                key={currentRoute}
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -20 }}
                transition={{ duration: reduceMotion ? 0 : DURATION.state, ease: EASE.state }}
                className="w-full"
              >
                <div className="max-w-5xl mx-auto flex flex-col gap-gutter-lg">{children}</div>
              </m.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Backdrop for FAB Menu */}
        <AnimatePresence>
          {isFabOpen && (
            <m.div
              key="fab-backdrop"
              className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] lg:hidden"
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : {
                      opacity: 0,
                      transition: { duration: DURATION.surfaceExit, ease: EASE.exit },
                    }
              }
              transition={{ duration: reduceMotion ? 0 : DURATION.state, ease: EASE.state }}
              onClick={() => setIsFabOpen(false)}
              aria-hidden="true"
            />
          )}
        </AnimatePresence>

        {/* Mobile Bottom Navigation Pill */}
        <div className="fixed bottom-4 left-4 right-20 z-30 pointer-events-none lg:hidden">
          <nav ref={mobileNavRef} aria-label="Navigasi bawah" className="pointer-events-auto relative max-w-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-full px-3 py-2 shadow-md flex items-center justify-around">
            {!reduceMotion && currentIndex >= 0 && (
              <m.div
                key="mobile-indicator"
                className="absolute bottom-full mb-2 w-2 h-1 bg-light-primary rounded-full"
                initial={false}
                animate={{ left: mobileIndicator.left }}
                transition={{ duration: DURATION.state, ease: EASE.state }}
                style={{ transform: 'translateX(-50%)' }}
              />
            )}
            {NAV_ITEMS.map((item) => {
              const isActive = item.key === currentRoute;
              return (
                <button
                  key={item.key}
                  type="button"
                  data-nav-active={isActive ? 'true' : 'false'}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleNavClick(item.key)}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-state-change ${
                    isActive ? 'bg-light-surface-container-low text-light-primary' : 'text-light-on-surface-variant'
                  }`}
                >
                  <span className="material-symbols-outlined" style={{ fontVariationSettings: isActive ? "'FILL' 1" : undefined }}>
                    {item.icon}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Floating Action Button & Speed Dial Menu Container */}
        <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end lg:hidden">
          <AnimatePresence>
            {isFabOpen && (
              <m.div
                key="fab-menu"
                role="menu"
                aria-orientation="vertical"
                aria-label="Menu tambah aksi"
                className="mb-3 flex flex-col items-end gap-2.5"
                initial={reduceMotion ? false : { opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  reduceMotion
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        y: 6,
                        scale: 0.98,
                        transition: { duration: DURATION.surfaceExit, ease: EASE.exit },
                      }
                }
                transition={{ duration: reduceMotion ? 0 : DURATION.surfaceEnter, ease: EASE.enter }}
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
              </m.div>
            )}
          </AnimatePresence>

          <button
            type="button"
            onClick={() => setIsFabOpen((prev) => !prev)}
            aria-label={isFabOpen ? 'Tutup menu aksi' : 'Buka menu tambah aksi'}
            aria-haspopup="menu"
            aria-expanded={isFabOpen}
            className="w-14 h-14 rounded-full bg-light-primary text-light-on-primary shadow-lg flex items-center justify-center hover:bg-light-primary-container transition-colors duration-state-change hover:scale-105 active:scale-95"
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
        <Toast message={toastMessage} />

    </div>
  );
}
