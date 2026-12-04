import React, { useState, useEffect, useMemo } from 'react';
import {
  fetchTaskActivities,
  createTaskActivity,
  deleteTaskActivity,
} from '../../../services/api';
import { formatTimeWib, formatActivityDateGroup } from '../../../utils/date';

const SYSTEM_ICONS = {
  created: 'add_task',
  status_changed: 'sync',
  subtask_completed: 'check_circle',
  subtask_uncompleted: 'radio_button_unchecked',
  deadline_changed: 'event',
  google_synced: 'calendar_month',
};

function ActivityItem({ activity, onDelete }) {
  const isManual = activity.type === 'manual_note';

  return (
    <li className="flex items-start gap-2.5">
      <span
        className={`mt-0.5 w-7 h-7 shrink-0 rounded-full flex items-center justify-center ${
          isManual
            ? 'bg-light-surface-container-low text-light-secondary'
            : 'bg-light-surface-container text-light-on-surface-variant'
        }`}
      >
        <span className="material-symbols-outlined text-body-md">
          {isManual ? 'edit_note' : SYSTEM_ICONS[activity.action] || 'bolt'}
        </span>
      </span>
      <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p
            className={`font-body text-body-sm ${
              isManual ? 'text-light-on-surface' : 'text-light-on-surface-variant'
            }`}
          >
            {activity.description}
          </p>
          <p className="font-label text-label-sm text-light-outline tabular-nums">
            {formatTimeWib(activity.created_at)}
          </p>
        </div>
        {isManual && onDelete && (
          <button
            type="button"
            onClick={() => onDelete(activity)}
            title="Hapus catatan ini"
            className="w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-light-outline hover:text-urgent hover:bg-light-error-container transition-colors"
          >
            <span className="material-symbols-outlined text-body-md">close</span>
          </button>
        )}
      </div>
    </li>
  );
}

export default function TaskActivityTimeline({ taskId, onChanged }) {
  const [activities, setActivities] = useState([]);
  const [total, setTotal] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async (all = showAll) => {
    if (!taskId) return;
    setLoading(true);
    try {
      const res = await fetchTaskActivities(taskId, all ? 'all' : '5');
      setActivities(res.activities);
      setTotal(res.total);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setShowAll(false);
    load(false);
  }, [taskId]);

  const grouped = useMemo(() => {
    const map = new Map();
    for (const a of activities) {
      const key = formatActivityDateGroup(a.created_at);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(a);
    }
    return [...map.entries()];
  }, [activities]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const text = note.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    try {
      await createTaskActivity(taskId, text);
      setNote('');
      await load(showAll);
      onChanged?.();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (activity) => {
    try {
      await deleteTaskActivity(taskId, activity.id);
      await load(showAll);
      onChanged?.();
    } catch (err) {
      console.error(err);
    }
  };

  const toggleShowAll = async () => {
    const next = !showAll;
    setShowAll(next);
    setLoading(true);
    try {
      const res = await fetchTaskActivities(taskId, next ? 'all' : '5');
      setActivities(res.activities);
      setTotal(res.total);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <fieldset className="border-t border-light-outline-variant/60 pt-gutter-sm">
      <legend className="font-label text-label-md text-light-on-surface mb-2">
        Activity Timeline
      </legend>

      <form onSubmit={handleSubmit} className="flex items-center gap-2 mb-3">
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Tambah catatan progres..."
          maxLength={255}
          className="flex-1 min-w-0 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
        />
        <button
          type="submit"
          disabled={submitting || !note.trim()}
          className="w-9 h-9 shrink-0 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center hover:bg-light-primary-container transition-colors disabled:opacity-50"
          aria-label="Tambah catatan progres"
        >
          <span className="material-symbols-outlined text-body-lg">send</span>
        </button>
      </form>

      {loading && activities.length === 0 ? (
        <p className="font-body text-body-sm text-light-on-surface-variant">Memuat aktivitas...</p>
      ) : activities.length === 0 ? (
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Belum ada aktivitas pada tugas ini.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {grouped.map(([dateLabel, items]) => (
            <div key={dateLabel} className="flex flex-col gap-2">
              <span className="font-label text-label-sm text-light-outline">{dateLabel}</span>
              <ul className="flex flex-col gap-2.5 border-l-2 border-light-outline-variant pl-3">
                {items.map((activity) => (
                  <ActivityItem key={activity.id} activity={activity} onDelete={handleDelete} />
                ))}
              </ul>
            </div>
          ))}

          {total > activities.length && !showAll && (
            <button
              type="button"
              onClick={toggleShowAll}
              className="self-start px-3 py-1 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low transition-colors"
            >
              Lihat semua ({total})
            </button>
          )}
          {showAll && total > 5 && (
            <button
              type="button"
              onClick={toggleShowAll}
              className="self-start px-3 py-1 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low transition-colors"
            >
              Tampilkan lebih sedikit
            </button>
          )}
        </div>
      )}
    </fieldset>
  );
}
