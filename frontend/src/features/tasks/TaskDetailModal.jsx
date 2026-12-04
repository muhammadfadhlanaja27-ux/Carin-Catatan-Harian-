import React, { useState, useEffect } from 'react';
import ModalShell from '../../components/motion/ModalShell';
import SubtaskList from './components/SubtaskList';
import TaskActivityTimeline from './components/TaskActivityTimeline';
import { fetchSubtasks } from '../../services/api';
import { formatFullDateIndo } from '../../utils/date';

const STATUS_LABELS = {
  todo: 'Belum Dimulai (Todo)',
  in_progress: 'Sedang Dikerjakan (In Progress)',
  done: 'Selesai (Done)',
};

const PRIORITY_LABELS = {
  high: 'Tinggi',
  medium: 'Sedang',
  low: 'Rendah',
};

export default function TaskDetailModal({ task, isOpen, onClose, onEdit, onChanged }) {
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
    if (isOpen) loadSubtasks();
  }, [task?.id, isOpen]);

  const handleSubtaskChange = () => {
    loadSubtasks();
    onChanged?.();
  };

  if (!task) return null;

  const isDone = task.status === 'done';
  const subtasksTotal = task.subtasks_total || 0;
  const subtasksCompleted = task.subtasks_completed || 0;
  const subtasksProgress = subtasksTotal > 0 ? Math.round((subtasksCompleted / subtasksTotal) * 100) : 0;

  return (
    <ModalShell isOpen={isOpen} onClose={onClose} className="max-w-md" labelledBy="task-detail-title">
      <header className="flex items-center justify-between pb-1 border-b border-light-outline-variant/60">
        <div className="min-w-0">
          <h2 id="task-detail-title" className="font-headline text-headline-md text-light-on-surface">
            Detail Tugas
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Rincian deadline, status, dan checklist
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center hover:bg-light-surface-container-low text-light-on-surface-variant"
        >
          <span className="material-symbols-outlined text-title-md">close</span>
        </button>
      </header>

      <div className="flex flex-col gap-gutter-sm overflow-y-auto">
        <h3
          className={`font-headline text-title-md text-light-on-surface ${
            isDone ? 'line-through text-light-on-surface-variant' : ''
          }`}
        >
          {task.title}
        </h3>

        {task.description && (
          <p className="font-body text-body-sm text-light-on-surface-variant whitespace-pre-wrap">
            {task.description}
          </p>
        )}

        <div className="flex flex-wrap gap-1.5">
          <span
            className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
              isDone
                ? 'bg-success-container text-on-success-container'
                : 'bg-light-surface-container text-light-on-surface'
            }`}
          >
            {STATUS_LABELS[task.status] || task.status}
          </span>
          {!isDone && (
            <span
              className={`px-2.5 py-0.5 rounded-full font-label text-label-sm tabular-nums ${
                task.urgency === 'urgent'
                  ? 'bg-urgent-container text-on-urgent-container'
                  : task.urgency === 'soon'
                    ? 'bg-soon-container text-on-soon-container'
                    : 'bg-scheduled-container text-on-scheduled-container'
              }`}
            >
              {task.urgency_label || task.urgency}
            </span>
          )}
          <span className="px-2.5 py-0.5 rounded-full font-label text-label-sm bg-light-surface-container text-light-on-surface">
            Prioritas {PRIORITY_LABELS[task.priority] || task.priority}
          </span>
          {task.recurrence_label && (
            <span className="px-2.5 py-0.5 rounded-full font-label text-label-sm bg-light-surface-container-low text-light-secondary inline-flex items-center gap-1">
              <span className="material-symbols-outlined text-body-md">repeat</span>
              {task.recurrence_label}
            </span>
          )}
        </div>

        <dl className="flex flex-col gap-1 font-body text-body-sm text-light-on-surface-variant border-t border-light-outline-variant/60 pt-gutter-sm">
          <div className="flex justify-between gap-2">
            <dt>Deadline</dt>
            <dd className="text-light-on-surface text-right tabular-nums">
              {task.deadline_date
                ? `${formatFullDateIndo(task.deadline_date)}${task.deadline_time ? `, ${task.deadline_time} WIB` : ''}`
                : 'Tanpa batas deadline'}
            </dd>
          </div>
          {task.recurrence_end_date && (
            <div className="flex justify-between gap-2">
              <dt>Perulangan berakhir</dt>
              <dd className="text-light-on-surface text-right tabular-nums">
                {formatFullDateIndo(task.recurrence_end_date)}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <dt>Jurnal terhubung</dt>
            <dd className="text-light-on-surface text-right tabular-nums">
              {task.journals_count || 0}
            </dd>
          </div>
        </dl>

        {subtasksTotal > 0 && (
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 rounded-full bg-light-surface-container overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-state-change ${
                  subtasksProgress === 100 ? 'bg-success' : 'bg-light-primary'
                }`}
                style={{ width: `${subtasksProgress}%` }}
              />
            </div>
            <span className="tabular-nums font-label text-label-sm text-light-on-surface-variant">
              {subtasksCompleted}/{subtasksTotal} · {subtasksProgress}%
            </span>
          </div>
        )}

        <fieldset className="border-t border-light-outline-variant/60 pt-gutter-sm">
          <legend className="font-label text-label-md text-light-on-surface mb-2">Checklist</legend>
          {loadingSubtasks ? (
            <p className="font-body text-body-sm text-light-on-surface-variant">Memuat checklist...</p>
          ) : subtasks.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Belum ada checklist pada tugas ini.
            </p>
          ) : (
            <SubtaskList taskId={task.id} subtasks={subtasks} isEditMode={false} onChange={handleSubtaskChange} />
          )}
        </fieldset>

        <TaskActivityTimeline taskId={task.id} onChanged={onChanged} />
      </div>

      <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant/60">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low transition-colors"
        >
          Tutup
        </button>
        <button
          type="button"
          onClick={() => onEdit?.(task)}
          className="inline-flex items-center gap-1 px-5 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container transition-colors"
        >
          <span className="material-symbols-outlined text-body-md">edit</span>
          Edit
        </button>
      </div>
    </ModalShell>
  );
}
