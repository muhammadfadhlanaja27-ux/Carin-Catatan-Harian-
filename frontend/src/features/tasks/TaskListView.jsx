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

export default function TaskListView({ onRecordProgress, showToast }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [status, setStatus] = useState('all');
  const [urgency, setUrgency] = useState('all');
  const [search, setSearch] = useState('');

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const loadTasks = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTasks({ status, urgency, search });
      setTasks(data);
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
  }, [status, urgency, search]);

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

  const handleOpenCreate = () => {
    setEditingTask(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (task) => {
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
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      showToast('Tugas berhasil dihapus');
    } catch (err) {
      alert(err.message || 'Gagal menghapus tugas');
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <TaskFilterBar
        status={status}
        onStatusChange={setStatus}
        urgency={urgency}
        onUrgencyChange={setUrgency}
        search={search}
        onSearchChange={setSearch}
        onOpenCreateModal={handleOpenCreate}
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
              : 'Belum ada tugas yang dibuat. Tambahkan tugas baru untuk mulai memantau deadline.'}
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
          >
            <span className="material-symbols-outlined text-body-md">add</span>
            <span>Tambah Tugas Pertama</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
          {tasks.map((task) => (
            <TaskCardFull
              key={task.id}
              task={task}
              onToggleStatus={handleToggleStatus}
              onEdit={handleOpenEdit}
              onDelete={handleDeleteTask}
              onRecordProgress={onRecordProgress}
            />
          ))}
        </div>
      )}

      <TaskFormModal
        isOpen={modalOpen}
        task={editingTask}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveTask}
      />
    </div>
  );
}
