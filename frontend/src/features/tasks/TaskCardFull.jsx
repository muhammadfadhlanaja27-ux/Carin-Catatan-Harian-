import React from 'react';
import { formatFullDateIndo } from '../../utils/date';
import { htmlToText } from '../../utils/notesHtml';

export default function TaskCardFull({
  task,
  onToggleStatus,
  onOpenDetail,
  onDelete,
  onRecordProgress,
}) {
  const isDone = task.status === 'done';

  const getUrgencyBadge = () => {
    switch (task.urgency) {
      case 'urgent':
        return {
          className: 'bg-urgent-container text-on-urgent-container',
          text: task.urgency_label || 'Mendesak',
        };
      case 'soon':
        return {
          className: 'bg-soon-container text-on-soon-container',
          text: task.urgency_label || 'Segera',
        };
      case 'scheduled':
      default:
        return {
          className: 'bg-scheduled-container text-on-scheduled-container',
          text: task.urgency_label || 'Terjadwal',
        };
    }
  };

  const getStatusLabel = () => {
    switch (task.status) {
      case 'done':
        return 'Done';
      case 'in_progress':
        return 'In Progress';
      case 'todo':
      default:
        return 'Todo';
    }
  };

  const getPriorityLabel = () => {
    switch (task.priority) {
      case 'high':
        return 'Prioritas Tinggi';
      case 'low':
        return 'Prioritas Rendah';
      case 'medium':
      default:
        return 'Prioritas Sedang';
    }
  };

  const urgencyBadge = getUrgencyBadge();
  const journalsCount = task.journals_count || 0;
  const isGoogleSynced = !!task.google_event_id;
  const subtasksTotal = task.subtasks_total || 0;
  const subtasksCompleted = task.subtasks_completed || 0;
  const subtasksProgress = subtasksTotal > 0 ? Math.round((subtasksCompleted / subtasksTotal) * 100) : 0;

  return (
    <article
      onClick={() => onOpenDetail?.(task)}
      className={`cursor-pointer rounded-xl border border-light-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-sm transition-colors duration-state-change hover:border-light-outline ${
        isDone
          ? 'bg-light-surface-container-low opacity-85'
          : 'bg-light-surface-container-lowest'
      }`}
    >
      <div className="flex flex-col gap-gutter-xs">
        {/* Header Badges */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {!isDone && (
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-sm tabular-nums ${urgencyBadge.className}`}
              >
                {urgencyBadge.text}
              </span>
            )}
            <span
              className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                isDone
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-light-surface-container text-light-on-surface'
              }`}
            >
              {getStatusLabel()}
            </span>
            {isGoogleSynced && (
              <span className="px-2 py-1 rounded-full bg-light-primary text-light-on-primary text-[10px] font-bold">
                Google Cal
              </span>
            )}
          </div>

           <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetail?.(task);
              }}
              className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors"
              title="Lihat detail tugas"
            >
              <span className="material-symbols-outlined text-title-md">visibility</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(task);
              }}
              className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant hover:text-urgent hover:bg-light-surface-container-low transition-colors"
              title="Hapus tugas"
            >
              <span className="material-symbols-outlined text-title-md">delete</span>
            </button>
          </div>
        </div>

        {/* Task Title & Description */}
        <div className="flex items-start gap-3 pt-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleStatus(task);
            }}
            aria-label={`Ubah status ${task.title}`}
            className={`mt-0.5 w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
              isDone
                ? 'bg-light-primary text-light-on-primary border-light-primary'
                : 'border-light-primary hover:bg-light-surface-container-low'
            }`}
          >
            {isDone && (
              <span className="material-symbols-outlined text-body-md">check</span>
            )}
          </button>

          <div className="flex flex-col gap-1 min-w-0 flex-1">
            <h2
              className={`font-headline text-title-md text-light-on-surface ${
                isDone ? 'line-through text-light-on-surface-variant' : ''
              }`}
            >
              {task.title}
            </h2>
            {task.description && (
              <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">
                {htmlToText(task.description)}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Footer Info & Actions */}
      <div className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant/60 font-label text-label-sm text-light-on-surface-variant">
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
            <span className="tabular-nums text-light-on-surface-variant">
              {subtasksCompleted}/{subtasksTotal} · {subtasksProgress}%
            </span>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span>
            {task.deadline_date
              ? `${isDone ? 'Tenggat' : 'Deadline'}: ${formatFullDateIndo(task.deadline_date)}${task.deadline_time ? `, ${task.deadline_time} WIB` : ''}`
              : 'Tanpa batas deadline'}
          </span>
          <span>{getPriorityLabel()}</span>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          {task.journals_count > 0 ? (
            <span className="text-xs text-light-secondary font-medium flex items-center gap-1">
              <span className="material-symbols-outlined text-body-sm">assignment</span>
              <span>{task.journals_count} jurnal terhubung</span>
            </span>
          ) : (
            <span className="text-xs text-light-outline">Belum ada jurnal tertaut</span>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRecordProgress(task);
              }}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low transition-colors"
            >
              <span className="material-symbols-outlined text-body-md">edit_note</span>
              <span>Catat Jurnal</span>
            </button>

            {task.google_event_id && (
              <button
                type="button"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-light-primary text-light-on-primary text-xs font-bold"
                title="Sudah tersinkron ke Google Calendar"
              >
                <span className="material-symbols-outlined text-body-sm">calendar_month</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}