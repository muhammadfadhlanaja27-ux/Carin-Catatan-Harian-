import React, { useState, useEffect } from 'react';
import ModalShell from '../../components/motion/ModalShell';
import SubtaskList from './components/SubtaskList';
import { fetchSubtasks } from '../../services/api';
import { getTodayWibDateString } from '../../utils/date';

export default function TaskFormModal({ task, isOpen, onClose, onSave }) {
  const isEdit = Boolean(task);

  const todayWib = getTodayWibDateString();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [deadlineTime, setDeadlineTime] = useState('');
  const [priority, setPriority] = useState('medium');
  const [status, setStatus] = useState('todo');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [subtasks, setSubtasks] = useState([]);
  const [loadingSubtasks, setLoadingSubtasks] = useState(false);

  const loadSubtasks = async () => {
    if (!task?.id) {
      setSubtasks([]);
      return;
    }
    setLoadingSubtasks(true);
    try {
      setSubtasks(await fetchSubtasks(task.id));
    } catch (err) {
      console.error(err);
      setSubtasks([]);
    } finally {
      setLoadingSubtasks(false);
    }
  };

  useEffect(() => {
    if (task) {
      setTitle(task.title || '');
      setDescription(task.description || '');
      setDeadlineDate(task.deadline_date || '');
      setDeadlineTime(task.deadline_time || '');
      setPriority(task.priority || 'medium');
      setStatus(task.status || 'todo');
    } else {
      setTitle('');
      setDescription('');
      setDeadlineDate('');
      setDeadlineTime('');
      setPriority('medium');
      setStatus('todo');
    }
    setError(null);
  }, [task, isOpen]);

  useEffect(() => {
    if (isOpen) loadSubtasks();
  }, [task?.id, isOpen]);

  useEffect(() => {
    if (!isEdit && deadlineDate && deadlineDate < todayWib) {
      setDeadlineTime('');
    }
  }, [deadlineDate, isEdit, todayWib]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Judul tugas wajib diisi');
      return;
    }

    // Validasi: deadline_time hanya boleh diisi jika deadline_date terisi
    if (deadlineTime && !deadlineDate) {
      setError('Tanggal deadline harus diisi terlebih dahulu sebelum menentukan jam deadline.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        deadline_date: deadlineDate || null,
        deadline_time: deadlineTime || null,
        priority,
        status,
      };

      await onSave(payload, task?.id);
      onClose();
    } catch (err) {
      console.error(err);
      setError(err.message || 'Gagal menyimpan tugas');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell isOpen={isOpen} onClose={onClose} className="max-w-md" labelledBy="task-form-title">
        <header className="flex items-center justify-between pb-1 border-b border-light-outline-variant/60">
          <div>
            <h2 id="task-form-title" className="font-headline text-headline-md text-light-on-surface">
              {isEdit ? 'Edit Tugas' : 'Tambah Tugas Baru'}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Kelola batas waktu dan prioritas pengerjaan
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-light-surface-container-low text-light-on-surface-variant"
          >
            <span className="material-symbols-outlined text-title-md">close</span>
          </button>
        </header>

        {error && (
          <div className="bg-light-error-container text-light-on-error-container px-3 py-2 rounded-md text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">
              Judul Tugas <span className="text-urgent">*</span>
            </span>
            <input
              type="text"
              required
              maxLength={200}
              placeholder="Contoh: Finalisasi Halaman Rekap Absensi"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-0"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">
              Deskripsi (Opsional)
            </span>
            <textarea
              rows={3}
              placeholder="Catatan atau detail rincian tugas..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
            ></textarea>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Tanggal Deadline (Opsional)
              </span>
              <input
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                min={isEdit && deadlineDate && deadlineDate < todayWib ? deadlineDate : todayWib}
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Jam Deadline (Opsional, HH:MM)
              </span>
              <input
                type="time"
                value={deadlineTime}
                onChange={(e) => setDeadlineTime(e.target.value)}
                disabled={!deadlineDate}
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0 disabled:bg-light-surface-container disabled:text-light-outline"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Prioritas</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
              >
                <option value="low">Rendah (Low)</option>
                <option value="medium">Sedang (Medium)</option>
                <option value="high">Tinggi (High)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Status Pengerjaan</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
              >
                <option value="todo">Belum Dimulai (Todo)</option>
                <option value="in_progress">Sedang Dikerjakan (In Progress)</option>
                <option value="done">Selesai (Done)</option>
              </select>
            </label>
          </div>

          {isEdit && (
            <fieldset className="border-t border-light-outline-variant/60 pt-gutter-sm mt-1">
              <legend className="font-label text-label-md text-light-on-surface mb-2">
                Checklist
              </legend>
              {loadingSubtasks ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">Memuat checklist...</p>
              ) : (
                <SubtaskList
                  taskId={task.id}
                  subtasks={subtasks}
                  isEditMode
                  onChange={loadSubtasks}
                />
              )}
            </fieldset>
          )}

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant/60 mt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container transition-colors disabled:opacity-50"
            >
              {submitting ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Buat Tugas'}
            </button>
          </div>
        </form>
    </ModalShell>
  );
}