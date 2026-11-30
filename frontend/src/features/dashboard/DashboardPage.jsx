import React, { useState, useEffect } from 'react';
import { fetchDashboard, updateTaskStatus } from '../../services/api';
import RecapSwitcher from './components/RecapSwitcher';
import DailyCard from './components/DailyCard';
import WeeklyCard from './components/WeeklyCard';
import MonthlyCard from './components/MonthlyCard';
import PriorityTaskList from './components/PriorityTaskList';

export default function DashboardPage({ onNavigateToCreate, onNavigateToHistory, showToast }) {
  const [period, setPeriod] = useState('daily');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dashboardData, setDashboardData] = useState(null);

  const loadDashboard = async (selectedPeriod) => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchDashboard(selectedPeriod);
      setDashboardData(data);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Gagal terhubung ke server');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard(period);
  }, [period]);

  const handlePeriodChange = (newPeriod) => {
    setPeriod(newPeriod);
  };

  const handleToggleTaskDone = async (task) => {
    const isCurrentlyDone = task.status === 'done';
    const nextStatus = isCurrentlyDone ? 'todo' : 'done';

    // Optimistic UI update
    setDashboardData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        priority_tasks: prev.priority_tasks.map((t) =>
          t.id === task.id ? { ...t, status: nextStatus } : t
        ),
      };
    });

    try {
      await updateTaskStatus(task.id, nextStatus);
      showToast(
        nextStatus === 'done'
          ? `Tugas "${task.title}" ditandai selesai`
          : `Status tugas "${task.title}" dikembalikan`
      );
      loadDashboard(period);
    } catch (err) {
      console.error(err);
      showToast('Gagal mengubah status tugas');
      loadDashboard(period);
    }
  };

  const handleRecordProgress = (task) => {
    onNavigateToCreate(task.id);
  };

  const recap = dashboardData?.recap;
  const priorityTasks = dashboardData?.priority_tasks || [];
  const urgentCount = priorityTasks.filter((t) => t.urgency === 'urgent').length;

  return (
    <>
      {/* Greeting Hero */}
      <section className="flex flex-col gap-gutter-xs">
        <p className="font-body text-body-md text-light-on-surface-variant">Selamat datang,</p>
        <h1 className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface">
          Dashboard Jurnal PKL
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Pantau progres aktivitas harian dan tugas mendekati deadline.
        </p>
      </section>

      {/* Segmented Tab Switcher */}
      <section aria-label="Rekap aktivitas PKL" className="flex flex-col gap-gutter-md">
        <RecapSwitcher activePeriod={period} onSelectPeriod={handlePeriodChange} />

        {loading ? (
          <div className="rounded-xl bg-light-surface-container border border-light-outline-variant p-gutter-lg flex items-center justify-center min-h-44">
            <span className="font-label text-label-md text-light-on-surface-variant animate-pulse">
              Memuat ringkasan rekap...
            </span>
          </div>
        ) : error ? (
          <div className="rounded-xl bg-light-error-container text-light-on-error-container p-gutter-lg flex items-center justify-between">
            <p className="font-body text-body-sm">{error}</p>
            <button
              onClick={() => loadDashboard(period)}
              className="px-3 py-1 bg-light-surface-container-lowest rounded-full text-light-on-surface font-label text-label-sm"
            >
              Coba Lagi
            </button>
          </div>
        ) : (
          <>
            {period === 'daily' && (
              <DailyCard
                recap={recap}
                urgentTaskCount={urgentCount}
                onOpenForm={() => onNavigateToCreate(null)}
              />
            )}
            {period === 'weekly' && <WeeklyCard recap={recap} />}
            {period === 'monthly' && <MonthlyCard recap={recap} />}
          </>
        )}
      </section>

      {/* Priority Tasks & Deadlines */}
      <PriorityTaskList
        tasks={priorityTasks}
        onToggleDone={handleToggleTaskDone}
        onRecordProgress={handleRecordProgress}
      />

      <p className="font-note text-note-hand text-light-secondary lg:hidden">
        Lebih baik dari kemarin
      </p>
    </>
  );
}
