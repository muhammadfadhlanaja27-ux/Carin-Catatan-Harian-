import React, { useState, useEffect, useRef } from 'react';
import AppLayout from './components/layout/AppLayout';
import DashboardPage from './features/dashboard/DashboardPage';
import JournalHistoryPage from './features/journals/JournalHistoryPage';
import CalendarPage from './features/calendar/CalendarPage';
import LoginPage from './features/auth/LoginPage';
import ProfilePage from './features/profile/ProfilePage';
import { PrivacyPage, TermsPage } from './features/legal/LegalPages';
import TaskFormModal from './features/tasks/TaskFormModal';
import TaskDetailModal from './features/tasks/TaskDetailModal';
import JournalFormModal from './features/journals/JournalFormModal';
import { createTask, fetchAuthMe, logout, updateTask } from './services/api';

function parseHash() {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) {
    // Route publik berbasis path: /privacy dan /terms (bisa dibuka tanpa login).
    const path = window.location.pathname.replace(/\/+$/, '');
    if (path.endsWith('/privacy')) return { route: 'privacy', params: {} };
    if (path.endsWith('/terms')) return { route: 'terms', params: {} };
    return { route: 'dashboard', params: {} };
  }

  const [path, queryString] = hash.split('?');
  const params = {};
  if (queryString) {
    new URLSearchParams(queryString).forEach((val, key) => {
      params[key] = val;
    });
  }

  return { route: path || 'dashboard', params };
}

export default function App() {
  const [routeInfo, setRouteInfo] = useState(parseHash());
  const [authStatus, setAuthStatus] = useState('loading');
  const [user, setUser] = useState(null);
  const [google, setGoogle] = useState(null);
  const [loginError, setLoginError] = useState('');
  const [toastMessage, setToastMessage] = useState(null);
  const [isGlobalTaskModalOpen, setIsGlobalTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [detailTask, setDetailTask] = useState(null);
  const [isJournalModalOpen, setIsJournalModalOpen] = useState(false);
  const [editingJournal, setEditingJournal] = useState(null);
  const [initialJournalActivityDate, setInitialJournalActivityDate] = useState(null);
  const [initialJournalTaskId, setInitialJournalTaskId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const handledAuthHashRef = useRef(false);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  const loadCurrentUser = async () => {
    try {
      const data = await fetchAuthMe();
      setUser(data.user);
      setGoogle(data.google);
      setAuthStatus('authenticated');
    } catch {
      setUser(null);
      setGoogle(null);
      setAuthStatus('guest');
    }
  };

  useEffect(() => {
    loadCurrentUser();

    const handleUnauthorized = () => {
      setUser(null);
      setGoogle(null);
      setAuthStatus('guest');
    };

    window.addEventListener('carin:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('carin:unauthorized', handleUnauthorized);
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      setRouteInfo(parseHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (handledAuthHashRef.current) return;

    const { login, error } = routeInfo.params;
    if (login === 'success') {
      handledAuthHashRef.current = true;
      showToast('Login berhasil. Google Calendar otomatis terhubung.');
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#profil`);
      setRouteInfo(parseHash());
      loadCurrentUser();
    } else if (error) {
      handledAuthHashRef.current = true;
      setLoginError(error);
      setAuthStatus('guest');
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#login`);
      setRouteInfo(parseHash());
    }
  }, [routeInfo.params]);

  const navigateTo = (route, params = {}) => {
    const query = new URLSearchParams(params).toString();
    const hash = query ? `#${route}?${query}` : `#${route}`;
    window.location.hash = hash;
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setGoogle(null);
    setAuthStatus('guest');
    setLoginError('');
    navigateTo('login');
    showToast('Berhasil keluar.');
  };

  const handleOpenCreateJournal = (taskId = null, activityDate = null) => {
    setInitialJournalActivityDate(activityDate);
    setInitialJournalTaskId(taskId);
    setEditingJournal(null);
    setIsJournalModalOpen(true);
  };

  const handleOpenCreateTask = () => {
    setEditingTask(null);
    setIsGlobalTaskModalOpen(true);
  };

  const handleSaveGlobalTask = async (payload) => {
    await createTask(payload);
    showToast('Tugas baru berhasil dibuat');
    setRefreshKey((k) => k + 1);
  };

  const handleSaveGlobalTaskEdit = async (payload, taskId) => {
    await updateTask(taskId, payload);
    showToast('Tugas berhasil diperbarui');
    setRefreshKey((k) => k + 1);
  };

  const handleEditJournal = (journal) => {
    setEditingJournal(journal);
    setIsJournalModalOpen(true);
  };

  const handleOpenTaskDetail = (task) => {
    setDetailTask(task);
  };

  const handleEditTask = (task) => {
    setDetailTask(null);
    setEditingTask(task);
    setIsGlobalTaskModalOpen(true);
  };

  const handleJournalSaved = (successMsg) => {
    setIsJournalModalOpen(false);
    setEditingJournal(null);
    setInitialJournalActivityDate(null);
    setInitialJournalTaskId(null);
    showToast(successMsg);
    setRefreshKey((k) => k + 1);
  };

  const handleJournalCancelled = () => {
    setIsJournalModalOpen(false);
    setEditingJournal(null);
    setInitialJournalActivityDate(null);
    setInitialJournalTaskId(null);
  };

  // Halaman hukum publik: dirender apa adanya, tanpa menunggu dan tanpa
  // memeriksa sesi, agar bisa dibuka langsung (termasuk saat refresh).
  if (routeInfo.route === 'privacy') return <PrivacyPage />;
  if (routeInfo.route === 'terms') return <TermsPage />;

  if (authStatus === 'loading') {
    return (
      <div className="min-h-screen bg-light-surface flex items-center justify-center px-page-margin">
        <div className="flex flex-col items-center gap-3 text-light-on-surface-variant">
          <span className="material-symbols-outlined text-headline-lg animate-spin">progress_activity</span>
          <p className="font-label text-label-md">Memuat sesi Carin...</p>
        </div>
      </div>
    );
  }

  if (authStatus === 'guest') {
    return <LoginPage errorMessage={loginError} />;
  }

  const route = routeInfo.route === 'login' ? 'dashboard' : routeInfo.route;
  const params = routeInfo.params;

  return (
    <>
      <AppLayout
        currentRoute={route}
        onNavigate={(r) => navigateTo(r)}
        toastMessage={toastMessage}
        onOpenQuickAdd={() => handleOpenCreateJournal()}
        onOpenCreateTask={handleOpenCreateTask}
        user={user}
      >
        {route === 'dashboard' && (
          <DashboardPage
            key={refreshKey}
            onNavigateToCreate={(taskId) => handleOpenCreateJournal(taskId)}
            onEditJournal={handleEditJournal}
            onEditTask={handleOpenTaskDetail}
            showToast={showToast}
          />
        )}

        {route === 'jurnal-tugas' && (
          <JournalHistoryPage
            key={refreshKey}
            initialSubtab={params.tab || 'jurnal'}
            onNavigateToCreate={(taskId) => handleOpenCreateJournal(taskId)}
            onEditJournal={handleEditJournal}
            showToast={showToast}
          />
        )}

        {route === 'kalender' && (
          <CalendarPage
            key={refreshKey}
            onNavigateToCreate={(taskId, date) => handleOpenCreateJournal(taskId, date)}
            onEditJournal={handleEditJournal}
            onEditTask={handleOpenTaskDetail}
          />
        )}

        {route === 'profil' && (
          <ProfilePage
            user={user}
            google={google}
            onGoogleChange={setGoogle}
            onLogout={handleLogout}
            showToast={showToast}
          />
        )}
      </AppLayout>

      <TaskFormModal
        isOpen={isGlobalTaskModalOpen}
        task={editingTask}
        onClose={() => {
          setIsGlobalTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSave={editingTask ? handleSaveGlobalTaskEdit : handleSaveGlobalTask}
      />

      <TaskDetailModal
        isOpen={Boolean(detailTask)}
        task={detailTask}
        onClose={() => setDetailTask(null)}
        onEdit={handleEditTask}
        onChanged={() => setRefreshKey((k) => k + 1)}
      />

      <JournalFormModal
        isOpen={isJournalModalOpen}
        journalId={editingJournal?.id}
        initialTaskId={initialJournalTaskId}
        initialActivityDate={initialJournalActivityDate}
        onSaved={handleJournalSaved}
        onClose={handleJournalCancelled}
      />
    </>
  );
}
