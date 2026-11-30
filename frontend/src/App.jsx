import React, { useState, useEffect } from 'react';
import AppLayout from './components/layout/AppLayout';
import DashboardPage from './features/dashboard/DashboardPage';
import JournalHistoryPage from './features/journals/JournalHistoryPage';
import JournalFormPage from './features/journals/JournalFormPage';
import CalendarPage from './features/calendar/CalendarPage';

function parseHash() {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return { route: 'dashboard', params: {} };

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
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  useEffect(() => {
    const handleHashChange = () => {
      setRouteInfo(parseHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateTo = (route, params = {}) => {
    const query = new URLSearchParams(params).toString();
    const hash = query ? `#${route}?${query}` : `#${route}`;
    window.location.hash = hash;
  };

  const handleOpenQuickAdd = (taskId = null, activityDate = null) => {
    navigateTo('catat-jurnal', {
      ...(taskId ? { task_id: taskId } : {}),
      ...(activityDate ? { activity_date: activityDate } : {}),
    });
  };

  const handleEditJournal = (journal) => {
    navigateTo('catat-jurnal', { id: journal.id });
  };

  const handleJournalSaved = (successMsg) => {
    showToast(successMsg);
    navigateTo('jurnal-tugas');
  };

  const handleCancelForm = () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      navigateTo('dashboard');
    }
  };

  const route = routeInfo.route;
  const params = routeInfo.params;

  return (
    <AppLayout
      currentRoute={route}
      onNavigate={(r) => navigateTo(r)}
      toastMessage={toastMessage}
      onOpenQuickAdd={() => handleOpenQuickAdd(null)}
    >
      {route === 'dashboard' && (
        <DashboardPage
          onNavigateToCreate={(taskId) => handleOpenQuickAdd(taskId)}
          onNavigateToHistory={() => navigateTo('jurnal-tugas')}
          showToast={showToast}
        />
      )}

      {route === 'jurnal-tugas' && (
        <JournalHistoryPage
          initialSubtab={params.tab || 'jurnal'}
          onNavigateToCreate={(taskId) => handleOpenQuickAdd(taskId)}
          onEditJournal={handleEditJournal}
          showToast={showToast}
        />
      )}

      {route === 'catat-jurnal' && (
        <JournalFormPage
          journalId={params.id}
          initialTaskId={params.task_id}
          initialActivityDate={params.activity_date}
          onSaved={handleJournalSaved}
          onCancel={handleCancelForm}
        />
      )}

      {route === 'kalender' && (
        <CalendarPage
          onNavigateToCreate={(taskId, date) => handleOpenQuickAdd(taskId, date)}
          onEditJournal={handleEditJournal}
        />
      )}
    </AppLayout>
  );
}
