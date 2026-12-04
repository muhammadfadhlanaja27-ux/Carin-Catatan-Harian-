import React from 'react';
import { formatFullDateIndo } from '../../../utils/date';

export default function TaskCard({ task, onToggleDone, onRecordProgress, onOpenTask }) {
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

  const badge = getUrgencyBadge();
  const isGoogleSynced = !!task.google_event_id;

  return (
    <article
      onClick={() => onOpenTask?.(task)}
      className="cursor-pointer bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex items-start justify-between gap-gutter-md transition-colors duration-state-change hover:border-light-outline"
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleDone(task);
          }}
          aria-label={`Tandai selesai: ${task.title}`}
          className={`mt-0.5 w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors duration-state-change ${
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
          <h3
            className={`font-headline text-title-md text-light-on-surface truncate ${
              isDone ? 'line-through opacity-60' : ''
            }`}
          >
            {task.title}
          </h3>

          <p className="font-body text-body-sm text-light-on-surface-variant truncate">
            {task.deadline_date
              ? `Tenggat ${formatFullDateIndo(task.deadline_date)}${task.deadline_time ? `, ${task.deadline_time} WIB` : ''}`
              : 'Tanpa batas deadline'}
            {task.priority ? ` · Prioritas ${task.priority.toUpperCase()}` : ''}
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span
              role="status"
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm tabular-nums ${badge.className}`}
            >
              <span>{badge.text}</span>
            </span>

            {isGoogleSynced && (
              <span className="px-2 py-1 rounded-full bg-light-primary text-light-on-primary text-[10px] font-bold">
                Google Cal
              </span>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRecordProgress(task);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-body-md">edit_note</span>
              <span>Catat Progres</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}