import React, { useState } from 'react';
import {
  createSubtask,
  deleteSubtask,
  toggleSubtask,
  updateSubtask,
} from '../../../services/api';
import { formatFullDateIndo } from '../../../utils/date';

function targetLabel(subtask) {
  if (!subtask.deadline_date) return null;
  const date = formatFullDateIndo(subtask.deadline_date);
  return subtask.deadline_time ? `Target selesai: ${date}, ${subtask.deadline_time} WIB` : `Target selesai: ${date}`;
}

function SubtaskItem({ taskId, subtask, level, isEditMode, onChange }) {
  const [expanded, setExpanded] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(subtask.title);
  const [childTitle, setChildTitle] = useState('');
  const [showTarget, setShowTarget] = useState(false);
  const hasChildren = subtask.children && subtask.children.length > 0;

  const updateTarget = async (patch) => {
    if (taskId) {
      const payload = { ...patch };
      if ('deadline_date' in payload && !payload.deadline_date) payload.deadline_time = null;
      await updateSubtask(taskId, subtask.id, payload);
      onChange?.();
      return;
    }
    onChange?.((prev) => {
      const mapItems = (items) =>
        items.map((item) =>
          item.id === subtask.id
            ? { ...item, ...patch }
            : { ...item, children: item.children ? mapItems(item.children) : item.children }
        );
      return mapItems(prev);
    });
  };

  const handleToggle = async () => {
    if (!taskId) {
      updateTarget({ is_completed: !subtask.is_completed });
      return;
    }
    await toggleSubtask(taskId, subtask.id);
    onChange?.();
  };

  const handleDelete = async () => {
    if (!taskId) {
      onChange?.((prev) =>
        prev
          .filter((item) => item.id !== subtask.id)
          .map((item) => (item.parent_id === subtask.id ? { ...item, parent_id: null } : item))
      );
      return;
    }
    if (!window.confirm(`Hapus "${subtask.title}" beserta subtask turunannya?`)) return;
    await deleteSubtask(taskId, subtask.id);
    onChange?.();
  };

  const handleSaveTitle = async () => {
    const title = editTitle.trim();
    if (!title) {
      setEditing(false);
      setEditTitle(subtask.title);
      return;
    }
    if (!taskId) {
      setEditing(false);
      updateTarget({ title });
      return;
    }
    if (title && title !== subtask.title) {
      await updateSubtask(taskId, subtask.id, { title });
      onChange?.();
    }
    setEditing(false);
  };

  const handleAddChild = async () => {
    const title = childTitle.trim();
    if (!title) return;
    if (!taskId) {
      setChildTitle('');
      setExpanded(true);
      onChange?.((prev) => [
        ...prev,
        {
          id: Date.now() + Math.random(),
          parent_id: subtask.id,
          title,
          is_completed: false,
          deadline_date: null,
          deadline_time: null,
          children: [],
        },
      ]);
      return;
    }
    await createSubtask(taskId, { title, parent_id: subtask.id });
    setChildTitle('');
    setExpanded(true);
    onChange?.();
  };

  const children = subtask.children || [];

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        {hasChildren || isEditMode ? (
          hasChildren ? (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-label={expanded ? 'Tutup sub-checklist' : 'Buka sub-checklist'}
              className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors"
            >
              <span className="material-symbols-outlined text-body-lg">
                {expanded ? 'expand_less' : 'expand_more'}
              </span>
            </button>
          ) : (
            <span className="w-10 h-10 shrink-0" aria-hidden="true" />
          )
        ) : (
          <span className="w-10 h-10 shrink-0" aria-hidden="true" />
        )}

        <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
          <input
            type="checkbox"
            checked={subtask.is_completed}
            onChange={handleToggle}
            className="w-5 h-5 shrink-0 rounded border-light-outline-variant text-light-primary focus:ring-2 focus:ring-light-primary"
          />
          {editing ? (
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onBlur={handleSaveTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveTitle();
                }
                if (e.key === 'Escape') setEditing(false);
              }}
              className="flex-1 min-w-0 bg-transparent border-b border-light-outline-variant outline-none font-body text-body-md text-light-on-surface"
              autoFocus
            />
          ) : (
            <span
              className={`flex-1 min-w-0 truncate font-body text-body-md ${
                subtask.is_completed
                  ? 'line-through text-light-on-surface-variant'
                  : 'text-light-on-surface'
              }`}
              onDoubleClick={() => isEditMode && setEditing(true)}
            >
              {subtask.title}
            </span>
          )}
        </label>

        {isEditMode && (
          <button
            type="button"
            onClick={() => setShowTarget((prev) => !prev)}
            title="Atur target selesai"
            className={`w-10 h-10 shrink-0 flex items-center justify-center rounded-full transition-colors ${
              subtask.deadline_date
                ? 'text-light-secondary'
                : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
            }`}
          >
            <span className="material-symbols-outlined text-body-lg">event</span>
          </button>
        )}

        {isEditMode && (
          <button
            type="button"
            onClick={handleDelete}
            title="Hapus subtask"
            className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full text-light-on-surface-variant hover:text-urgent hover:bg-light-error-container transition-colors"
          >
            <span className="material-symbols-outlined text-body-lg">delete</span>
          </button>
        )}
      </div>

      {isEditMode && showTarget && (
        <div className="flex flex-wrap items-center gap-2 pl-12">
          <input
            type="date"
            value={subtask.deadline_date || ''}
            onChange={(e) => updateTarget({ deadline_date: e.target.value || null })}
            aria-label="Tanggal selesai checklist"
            className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
          />
          <input
            type="time"
            value={subtask.deadline_time || ''}
            onChange={(e) => updateTarget({ deadline_time: e.target.value || null })}
            disabled={!subtask.deadline_date}
            aria-label="Jam selesai checklist"
            className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0 disabled:bg-light-surface-container disabled:text-light-outline"
          />
        </div>
      )}

      {!isEditMode && subtask.deadline_date && (
        <span className="pl-12 font-label text-label-sm text-light-on-surface-variant tabular-nums">
          {targetLabel(subtask)}
        </span>
      )}

      {expanded && hasChildren && (
        <div style={{ marginLeft: 40 }} className="flex flex-col gap-1">
          {children.map((child) => (
            <SubtaskItem
              key={child.id}
              taskId={taskId}
              subtask={child}
              level={level + 1}
              isEditMode={isEditMode}
              onChange={onChange}
            />
          ))}
        </div>
      )}

      {expanded && isEditMode && (
        <div className="flex items-center gap-2" style={{ marginLeft: 40 }}>
          <input
            type="text"
            value={childTitle}
            onChange={(e) => setChildTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddChild();
              }
            }}
            placeholder="Tambah sub-item..."
            maxLength={200}
            className="flex-1 min-w-0 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
          />
          <button
            type="button"
            onClick={handleAddChild}
            className="w-10 h-10 shrink-0 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center hover:bg-light-primary-container transition-colors"
            aria-label="Tambah sub-item"
          >
            <span className="material-symbols-outlined text-body-lg">add</span>
          </button>
        </div>
      )}
    </div>
  );
}

function buildTree(items) {
  const hasParentRefs = items.some((i) => i.parent_id);
  if (!hasParentRefs) return items;
  const byId = new Map(items.map((i) => [i.id, { ...i, children: [] }]));
  const roots = [];
  for (const item of byId.values()) {
    if (item.parent_id && byId.has(item.parent_id)) {
      byId.get(item.parent_id).children.push(item);
    } else {
      roots.push(item);
    }
  }
  return roots;
}

export default function SubtaskList({ taskId, subtasks = [], isEditMode = false, onChange }) {
  const [newTitle, setNewTitle] = useState('');
  const tree = buildTree(subtasks);

  const handleAddRoot = async () => {
    const title = newTitle.trim();
    if (!title) return;
    if (!taskId) {
      setNewTitle('');
      onChange?.((prev) => [
        ...prev,
        {
          id: Date.now() + Math.random(),
          parent_id: null,
          title,
          is_completed: false,
          deadline_date: null,
          deadline_time: null,
          children: [],
        },
      ]);
      return;
    }
    await createSubtask(taskId, { title, parent_id: null });
    setNewTitle('');
    onChange?.();
  };

  return (
    <div className="flex flex-col gap-2">
      {tree.map((subtask) => (
        <SubtaskItem
          key={subtask.id}
          taskId={taskId}
          subtask={subtask}
          level={0}
          isEditMode={isEditMode}
          onChange={onChange}
        />
      ))}

      {isEditMode && (
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddRoot();
              }
            }}
            placeholder="Tambah checklist..."
            maxLength={200}
            className="flex-1 min-w-0 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
          />
          <button
            type="button"
            onClick={handleAddRoot}
            className="w-10 h-10 shrink-0 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center hover:bg-light-primary-container transition-colors"
            aria-label="Tambah checklist"
          >
            <span className="material-symbols-outlined text-body-lg">add</span>
          </button>
        </div>
      )}
    </div>
  );
}
