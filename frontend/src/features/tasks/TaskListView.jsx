import React, { useState, useEffect } from 'react';
import {
  fetchTasks,
  createTask,
  updateTask,
  deleteTask,
  updateTaskStatus,
} from '../../services/api';
import TaskFilterBar from './TaskFilterBar';
import TaskCardFull from './TaskCardFull';
import TaskFormModal from './TaskFormModal';
import TaskDetailModal from './TaskDetailModal';
import Pagination from '../../components/Pagination';
import { useStaggerReveal } from '../../hooks/useStaggerReveal';

export default function TaskListView({ onRecordProgress, showToast }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [status, setStatus] = useState('all');
  const [urgency, setUrgency] = useState('all');
  const [search, setSearch] = useState('');

  // Pagination
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [paginationMeta, setPaginationMeta] = useState(null);
  const staggerRef = useStaggerReveal(
    `${status}-${urgency}-${search}-${page}-${perPage}-${loading ? 'loading' : 'ready'}-${tasks.length}`
  );

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [detailTask, setDetailTask] = useState(null);

  const loadTasks = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchTasks({ status, urgency, search, page, per_page: perPage });
      setTasks(res.data);
      setPaginationMeta(res.meta);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Gagal memuat tugas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadTasks();
    }, 250);
    return () => clearTimeout(timer);
  }, [status, urgency, search, page, perPage]);

  const handleStatusChange = (val) => {
    setStatus(val);
    setPage(1);
  };

  const handleUrgencyChange = (val) => {
    setUrgency(val);
    setPage(1);
  };

  const handleSearchChange = (val) => {
    setSearch(val);
    setPage(1);
  };

  const handlePerPageChange = (val) => {
    setPerPage(val);
    setPage(1);
  };

  const handleToggleStatus = async (task) => {
    const nextStatus = task.status === 'done' ? 'todo' : 'done';

    // Optimistic UI update
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
    );

    try {
      await updateTaskStatus(task.id, nextStatus);
      showToast(
        nextStatus === 'done'
          ? `Tugas "${task.title}" ditandai selesai`
          : `Status tugas "${task.title}" dikembalikan ke Todo`
      );
      loadTasks();
    } catch (err) {
      console.error(err);
      showToast('Gagal mengubah status tugas');
      loadTasks();
    }
  };

  const handleOpenDetail = (task) => {
    setDetailTask(task);
  };

  const handleOpenEdit = (task) => {
    setDetailTask(null);
    setEditingTask(task);
    setModalOpen(true);
  };

  const handleSaveTask = async (payload, id) => {
    if (id) {
      await updateTask(id, payload);
      showToast('Tugas berhasil diperbarui');
    } else {
      await createTask(payload);
      showToast('Tugas baru berhasil dibuat');
    }
    loadTasks();
  };

  const handleDeleteTask = async (task) => {
    if (!window.confirm(`Hapus tugas "${task.title}"? Jurnal terkait tidak akan dihapus.`)) {
      return;
    }

    try {
      await deleteTask(task.id);
      showToast('Tugas berhasil dihapus');
      if (tasks.length === 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      } else {
        loadTasks();
      }
    } catch (err) {
      alert(err.message || 'Gagal menghapus tugas');
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <TaskFilterBar
        status={status}
        onStatusChange={handleStatusChange}
        urgency={urgency}
        onUrgencyChange={handleUrgencyChange}
        search={search}
        onSearchChange={handleSearchChange}
      />

      {loading ? (
        <div className="rounded-xl bg-light-surface-container border border-light-outline-variant p-gutter-lg flex items-center justify-center min-h-48">
          <p className="font-label text-label-md text-light-on-surface-variant animate-pulse">
            Memuat daftar tugas...
          </p>
        </div>
      ) : error ? (
        <div className="rounded-xl bg-light-error-container text-light-on-error-container p-gutter-lg flex items-center justify-between">
          <p className="font-body text-body-sm">{error}</p>
          <button
            onClick={loadTasks}
            className="px-3 py-1 bg-light-surface-container-lowest rounded-full text-light-on-surface font-label text-label-sm"
          >
            Coba Lagi
          </button>
        </div>
      ) : tasks.length === 0 ? (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-xl text-center flex flex-col items-center justify-center gap-2">
          <span className="material-symbols-outlined text-headline-lg text-light-on-surface-variant">
            task_alt
          </span>
          <p className="font-headline text-title-md text-light-on-surface">Tidak ada tugas ditemukan</p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {search || status !== 'all' || urgency !== 'all'
              ? 'Tidak ada tugas yang sesuai dengan kriteria filter.'
              : 'Belum ada tugas yang dibuat. Gunakan tombol (+) di pojok kanan bawah untuk menambah tugas baru.'}
          </p>
        </div>
      ) : (
        <>
          <div ref={staggerRef} className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
            {tasks.map((task) => (
              <TaskCardFull
                key={task.id}
                task={task}
                onToggleStatus={handleToggleStatus}
                onOpenDetail={handleOpenDetail}
                onDelete={handleDeleteTask}
                onRecordProgress={onRecordProgress}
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

      <TaskFormModal
        isOpen={modalOpen}
        task={editingTask}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveTask}
      />

      <TaskDetailModal
        isOpen={Boolean(detailTask)}
        task={detailTask}
        onClose={() => setDetailTask(null)}
        onEdit={handleOpenEdit}
        onChanged={loadTasks}
      />
    </div>
  );
}
