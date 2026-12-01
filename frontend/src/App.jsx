import React, { useState, useEffect } from 'react';
import AppLayout from './components/layout/AppLayout';
import DashboardPage from './features/dashboard/DashboardPage';
import JournalHistoryPage from './features/journals/JournalHistoryPage';
import CalendarPage from './features/calendar/CalendarPage';
import TaskFormModal from './features/tasks/TaskFormModal';
import JournalFormModal from './features/journals/JournalFormModal';
import { createTask, updateTask } from './services/api';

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
  const [isGlobalTaskModalOpen, setIsGlobalTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [isJournalModalOpen, setIsJournalModalOpen] = useState(false);
  const [editingJournal, setEditingJournal] = useState(null);
  const [initialJournalActivityDate, setInitialJournalActivityDate] = useState(null);
  const [initialJournalTaskId, setInitialJournalTaskId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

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

  // Handle Google OAuth callback parameters
  useEffect(() => {
    const params = routeInfo.params;
    if (params.google_connected === 'true') {
      showToast('Google Calendar berhasil terhubung');
      // Clear the parameter by navigating without it
      navigateTo('kalender');
    } else if (params.google_error) {
      showToast(`Google Calendar error: ${params.google_error}`);
      navigateTo('kalender');
    }
  }, [routeInfo.params]);

  const navigateTo = (route, params = {}) => {
    const query = new URLSearchParams(params).toString();
    const hash = query ? `#${route}?${query}` : `#${route}`;
    window.location.hash = hash;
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

  const handleEditTask = (task) => {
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

  const route = routeInfo.route;
  const params = routeInfo.params;

  return (
    <>
      <AppLayout
        currentRoute={route}
        onNavigate={(r) => navigateTo(r)}
        toastMessage={toastMessage}
        onOpenQuickAdd={() => handleOpenCreateJournal()}
        onOpenCreateTask={handleOpenCreateTask}
      >
        {route === 'dashboard' && (
          <DashboardPage
            key={refreshKey}
            onNavigateToCreate={(taskId) => handleOpenCreateJournal(taskId)}
            onEditJournal={handleEditJournal}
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
            onEditTask={handleEditTask}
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
