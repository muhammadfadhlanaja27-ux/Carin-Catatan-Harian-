import React, { useState, useEffect, lazy, Suspense } from 'react';
import ModalShell from '../../components/motion/ModalShell';
import SubtaskList from './components/SubtaskList';
import { fetchSubtasks } from '../../services/api';
import { getTodayWibDateString } from '../../utils/date';
import { toStoredNote } from '../../utils/notesHtml';

const RichTextEditor = lazy(() => import('../../components/editor/RichTextEditor'));

export default function TaskFormModal({ task, isOpen, onClose, onSave }) {
  const isEdit = Boolean(task);

  const todayWib = getTodayWibDateString();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [deadlineTime, setDeadlineTime] = useState('');
  const [priority, setPriority] = useState('medium');
  const [status, setStatus] = useState('todo');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrencePattern, setRecurrencePattern] = useState('daily');
  const [recurrenceDays, setRecurrenceDays] = useState([]);
  const [recurrenceEndDate, setRecurrenceEndDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [subtasks, setSubtasks] = useState([]);
  const [newSubtasks, setNewSubtasks] = useState([]);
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
      setIsRecurring(Boolean(task.is_recurring));
      const days = Array.isArray(task.recurrence_days) ? task.recurrence_days : [];
      if (task.recurrence_type === 'weekly') {
        if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) {
          setRecurrencePattern('weekdays');
        } else if (days.length === 2 && days.includes(0) && days.includes(6)) {
          setRecurrencePattern('weekend');
        } else {
          setRecurrencePattern('weekly');
          setRecurrenceDays(days);
        }
      } else {
        setRecurrencePattern(task.recurrence_type || 'daily');
        setRecurrenceDays([]);
      }
      setRecurrenceEndDate(task.recurrence_end_date || '');
    } else {
      setTitle('');
      setDescription('');
      setDeadlineDate('');
      setDeadlineTime('');
      setPriority('medium');
      setStatus('todo');
      setIsRecurring(false);
      setRecurrencePattern('daily');
      setRecurrenceDays([]);
      setRecurrenceEndDate('');
    }
    setNewSubtasks([]);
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

    if (isRecurring && !deadlineDate) {
      setError('Tugas berulang wajib memiliki tanggal deadline sebagai acuan perulangan.');
      return;
    }

    if (isRecurring && recurrencePattern === 'weekly' && recurrenceDays.length === 0) {
      setError('Pilih minimal satu hari untuk pola "Hari tertentu dalam seminggu".');
      return;
    }

    setSubmitting(true);
    setError(null);

    const recurrenceType =
      recurrencePattern === 'weekdays' || recurrencePattern === 'weekend' || recurrencePattern === 'weekly'
        ? 'weekly'
        : recurrencePattern;
    const patternDays =
      recurrencePattern === 'weekdays'
        ? [1, 2, 3, 4, 5]
        : recurrencePattern === 'weekend'
          ? [0, 6]
          : recurrencePattern === 'weekly'
            ? recurrenceDays
            : null;

    try {
      const payload = {
        title: title.trim(),
        description: toStoredNote(description) || null,
        deadline_date: deadlineDate || null,
        deadline_time: deadlineTime || null,
        priority,
        status,
        is_recurring: isRecurring,
        recurrence_type: isRecurring ? recurrenceType : null,
        recurrence_days: isRecurring && patternDays && patternDays.length > 0 ? patternDays : null,
        recurrence_end_date: isRecurring && recurrenceEndDate ? recurrenceEndDate : null,
      };

      if (!isEdit) {
        payload.subtasks = newSubtasks
          .filter((s) => s.title.trim())
          .map((s) => ({
            title: s.title.trim(),
            is_completed: Boolean(s.is_completed),
            deadline_date: s.deadline_date || null,
            deadline_time: s.deadline_date && s.deadline_time ? s.deadline_time : null,
          }));
      }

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
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      className="max-w-md max-h-[calc(100vh-2rem)] supports-[height:100dvh]:max-h-[calc(100dvh-2rem)]"
      labelledBy="task-form-title"
    >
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

        <form onSubmit={handleSubmit} className="min-h-0 flex flex-col gap-gutter-sm overflow-y-auto">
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

          <div className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">
              Deskripsi (Opsional)
            </span>
            <Suspense
              fallback={
                <div className="h-20 rounded-md border border-light-outline-variant bg-light-surface-container-lowest" />
              }
            >
              <RichTextEditor value={description} onChange={setDescription} rows={3} />
            </Suspense>
          </div>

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

          <fieldset className="border-t border-light-outline-variant/60 pt-gutter-sm mt-1">
            <legend className="font-label text-label-md text-light-on-surface mb-2">
              Tugas Berulang
            </legend>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="w-5 h-5 rounded border-light-outline-variant text-light-primary focus:ring-2 focus:ring-light-primary"
              />
              <span className="font-body text-body-md text-light-on-surface">
                Ulangi tugas ini secara berkala
              </span>
            </label>

            {isRecurring && (
              <div className="flex flex-col gap-gutter-sm mt-2">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Pola Perulangan</span>
                  <select
                    value={recurrencePattern}
                    onChange={(e) => setRecurrencePattern(e.target.value)}
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
                  >
                    <option value="daily">Harian</option>
                    <option value="weekdays">Hari kerja (Senin–Jumat)</option>
                    <option value="weekend">Akhir pekan (Sabtu–Minggu)</option>
                    <option value="weekly">Hari tertentu dalam seminggu</option>
                    <option value="monthly">Akhir bulan</option>
                  </select>
                </label>

                {recurrencePattern === 'weekly' && (
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface">Pilih hari</span>
                    <div className="flex flex-wrap gap-2">
                      {[
                        [1, 'Sen'],
                        [2, 'Sel'],
                        [3, 'Rab'],
                        [4, 'Kam'],
                        [5, 'Jum'],
                        [6, 'Sab'],
                        [0, 'Min'],
                      ].map(([value, label]) => (
                        <label
                          key={value}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border cursor-pointer font-label text-label-sm transition-colors ${
                            recurrenceDays.includes(value)
                              ? 'bg-light-primary text-light-on-primary border-light-primary'
                              : 'border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={recurrenceDays.includes(value)}
                            onChange={(e) =>
                              setRecurrenceDays((prev) =>
                                e.target.checked
                                  ? [...prev, value].sort((a, b) => a - b)
                                  : prev.filter((d) => d !== value)
                              )
                            }
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">
                    Berakhir pada (Opsional, WIB)
                  </span>
                  <input
                    type="date"
                    value={recurrenceEndDate}
                    onChange={(e) => setRecurrenceEndDate(e.target.value)}
                    min={deadlineDate || todayWib}
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
                  />
                </label>
              </div>
            )}
          </fieldset>

          <fieldset className="border-t border-light-outline-variant/60 pt-gutter-sm mt-1">
            <legend className="font-label text-label-md text-light-on-surface mb-2">
              Checklist
            </legend>
            {isEdit ? (
              loadingSubtasks ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">Memuat checklist...</p>
              ) : (
                <SubtaskList
                  taskId={task.id}
                  subtasks={subtasks}
                  isEditMode
                  onChange={loadSubtasks}
                />
              )
            ) : (
              <SubtaskList
                taskId={null}
                subtasks={newSubtasks}
                isEditMode
                onChange={setNewSubtasks}
              />
            )}
          </fieldset>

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