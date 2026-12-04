import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  fetchJournals,
  fetchTasks,
  updateTaskStatus,
  deleteJournal,
} from '../../../services/api';
import {
  getTodayWibMonthString,
  getPreviousMonth,
  getNextMonth,
  getMonthDateRange,
  formatMonthYearIndo,
} from '../../../utils/date';
import TaskCard from './TaskCard';
import TaskDetailModal from '../../tasks/TaskDetailModal';
import JournalCard from '../../journals/components/JournalCard';
import JournalDetailModal from '../../journals/JournalDetailModal';
import Pagination from '../../../components/Pagination';
import { useStaggerReveal } from '../../../hooks/useStaggerReveal';

export default function DashboardListSection({
  onRecordProgress,
  onEditJournal,
  onEditTask,
  showToast,
  onRefreshDashboard,
}) {
  const [detailTask, setDetailTask] = useState(null);
  const [detailJournal, setDetailJournal] = useState(null);
  const todayMonth = getTodayWibMonthString();
  const [activeTab, setActiveTab] = useState('tugas');
  const [month, setMonth] = useState(todayMonth);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const [items, setItems] = useState([]);
  const [paginationMeta, setPaginationMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const requestIdRef = useRef(0);
  const staggerRef = useStaggerReveal(
    `${activeTab}-${month}-${page}-${perPage}-${loading ? 'loading' : 'ready'}-${items.length}`
  );

  const loadList = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    setLoading(true);
    setError(null);
    try {
      if (activeTab === 'tugas') {
        const res = await fetchTasks({ month, page, per_page: perPage });
        if (requestId !== requestIdRef.current) return;
        setItems(res.data);
        setPaginationMeta(res.meta);
      } else {
        const { from, to } = getMonthDateRange(month);
        const res = await fetchJournals({ from, to, page, per_page: perPage });
        if (requestId !== requestIdRef.current) return;
        setItems(res.data);
        setPaginationMeta(res.meta);
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error(err);
      setError(err.message || 'Gagal memuat daftar');
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [activeTab, month, page, perPage]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handleTabChange = (tab) => {
    if (tab === activeTab) return;
    setLoading(true);
    setActiveTab(tab);
    setPage(1);
    setItems([]);
    setPaginationMeta(null);
  };

  const handleMonthChange = (nextMonth) => {
    setLoading(true);
    setMonth(nextMonth);
    setPage(1);
    setItems([]);
    setPaginationMeta(null);
  };

  const handlePerPageChange = (value) => {
    setLoading(true);
    setPerPage(value);
    setPage(1);
  };

  const handleToggleTaskDone = async (task) => {
    const nextStatus = task.status === 'done' ? 'todo' : 'done';

    try {
      await updateTaskStatus(task.id, nextStatus);
      showToast(
        nextStatus === 'done'
          ? `Tugas "${task.title}" ditandai selesai`
          : `Status tugas "${task.title}" dikembalikan`
      );
      loadList();
      if (onRefreshDashboard) onRefreshDashboard();
    } catch (err) {
      console.error(err);
      showToast('Gagal mengubah status tugas');
    }
  };

  const handleDeleteJournal = async (journal) => {
    if (!window.confirm(`Hapus jurnal "${journal.title}"?`)) return;

    try {
      await deleteJournal(journal.id);
      showToast('Jurnal harian berhasil dihapus');
      if (onRefreshDashboard) onRefreshDashboard();
      if (items.length === 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      } else {
        loadList();
      }
    } catch (err) {
      alert(err.message || 'Gagal menghapus jurnal');
    }
  };

  const isTaskTab = activeTab === 'tugas';
  const emptyTitle = isTaskTab ? 'Belum ada tugas pada bulan ini' : 'Belum ada jurnal pada bulan ini';
  const emptyDescription = isTaskTab
    ? 'Tugas tanpa deadline tetap tampil, sedangkan tugas bertanggal mengikuti bulan yang dipilih.'
    : 'Pilih bulan lain atau catat jurnal baru untuk mulai mengisi riwayat.';

  return (
    <section className="flex flex-col gap-gutter-md">
      <div className="flex flex-col gap-gutter-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">Daftar Aktivitas</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Telusuri tugas dan jurnal berdasarkan bulan (WIB)
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Pilih daftar aktivitas"
            className="grid grid-cols-2 sm:inline-flex p-1 rounded-full bg-light-surface-container border border-light-outline-variant w-full sm:w-fit shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isTaskTab}
              onClick={() => handleTabChange('tugas')}
              className={`px-gutter-md py-1.5 rounded-full font-label text-label-md text-center transition-colors duration-state-change ${
                isTaskTab
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Daftar Tugas
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isTaskTab}
              onClick={() => handleTabChange('jurnal')}
              className={`px-gutter-md py-1.5 rounded-full font-label text-label-md text-center transition-colors duration-state-change ${
                !isTaskTab
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Daftar Jurnal
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xl px-gutter-md py-2.5">
          <div className="flex items-center gap-2 text-light-on-surface-variant">
            <span className="material-symbols-outlined text-title-md">calendar_month</span>
            <span className="font-label text-label-md">Filter bulan</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleMonthChange(getPreviousMonth(month))}
              aria-label="Bulan sebelumnya"
              className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-md">chevron_left</span>
            </button>

            <span className="min-w-24 sm:min-w-32 text-center font-label text-label-md text-light-on-surface tabular-nums">
              {formatMonthYearIndo(month)}
            </span>

            <button
              type="button"
              onClick={() => handleMonthChange(getNextMonth(month))}
              aria-label="Bulan berikutnya"
              className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-md">chevron_right</span>
            </button>

            {month !== todayMonth && (
              <button
                type="button"
                onClick={() => handleMonthChange(todayMonth)}
                className="ml-1 px-3 py-1 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low transition-colors duration-state-change"
              >
                Bulan Ini
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl bg-light-surface-container border border-light-outline-variant p-gutter-lg flex items-center justify-center min-h-48">
          <p className="font-label text-label-md text-light-on-surface-variant animate-pulse">
            {isTaskTab ? 'Memuat daftar tugas...' : 'Memuat daftar jurnal...'}
          </p>
        </div>
      ) : error ? (
        <div className="rounded-xl bg-light-error-container text-light-on-error-container p-gutter-lg flex items-center justify-between">
          <p className="font-body text-body-sm">{error}</p>
          <button
            type="button"
            onClick={loadList}
            className="px-3 py-1 bg-light-surface-container-lowest rounded-full text-light-on-surface font-label text-label-sm"
          >
            Coba Lagi
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-xl text-center flex flex-col items-center justify-center gap-2">
          <span className="material-symbols-outlined text-headline-lg text-light-on-surface-variant">
            {isTaskTab ? 'task_alt' : 'auto_stories'}
          </span>
          <p className="font-headline text-title-md text-light-on-surface">{emptyTitle}</p>
          <p className="font-body text-body-sm text-light-on-surface-variant">{emptyDescription}</p>
        </div>
      ) : (
        <>
          <div ref={staggerRef} className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-sm">
            {isTaskTab
              ? items.map((task) => (
                   <TaskCard
                     key={task.id}
                     task={task}
                     onToggleDone={handleToggleTaskDone}
                     onRecordProgress={onRecordProgress}
                     onOpenTask={setDetailTask}
                   />
                ))
              : items.map((journal) => (
                  <JournalCard
                    key={journal.id}
                    journal={journal}
                    onEdit={onEditJournal}
                    onDelete={handleDeleteJournal}
                    onOpenDetail={setDetailJournal}
                  />
                ))}
          </div>

          <Pagination
            meta={paginationMeta}
            onPageChange={setPage}
            onPerPageChange={handlePerPageChange}
          />
        </>
      )}

      <TaskDetailModal
        isOpen={Boolean(detailTask)}
        task={detailTask}
        onClose={() => setDetailTask(null)}
        onEdit={(task) => {
          setDetailTask(null);
          onEditTask?.(task);
        }}
        onChanged={() => {
          loadList();
          if (onRefreshDashboard) onRefreshDashboard();
        }}
      />

      <JournalDetailModal
        isOpen={Boolean(detailJournal)}
        journal={detailJournal}
        onClose={() => setDetailJournal(null)}
        onEdit={onEditJournal}
      />
    </section>
  );
}
