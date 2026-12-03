import React, { useState } from 'react';
import {
  createSubtask,
  deleteSubtask,
  toggleSubtask,
  updateSubtask,
} from '../../../services/api';

function SubtaskItem({ taskId, subtask, level, isEditMode, onChange }) {
  const [expanded, setExpanded] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(subtask.title);
  const [childTitle, setChildTitle] = useState('');
  const hasChildren = subtask.children && subtask.children.length > 0;

  const handleToggle = async () => {
    await toggleSubtask(taskId, subtask.id);
    onChange?.();
  };

  const handleDelete = async () => {
    if (!window.confirm(`Hapus "${subtask.title}" beserta subtask turunannya?`)) return;
    await deleteSubtask(taskId, subtask.id);
    onChange?.();
  };

  const handleSaveTitle = async () => {
    const title = editTitle.trim();
    if (title && title !== subtask.title) {
      await updateSubtask(taskId, subtask.id, { title });
      onChange?.();
    }
    setEditing(false);
  };

  const handleAddChild = async () => {
    const title = childTitle.trim();
    if (!title) return;
    await createSubtask(taskId, { title, parent_id: subtask.id });
    setChildTitle('');
    setExpanded(true);
    onChange?.();
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        {hasChildren ? (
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
            onClick={handleDelete}
            title="Hapus subtask"
            className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full text-light-on-surface-variant hover:text-urgent hover:bg-light-error-container transition-colors"
          >
            <span className="material-symbols-outlined text-body-lg">delete</span>
          </button>
        )}
      </div>

      {expanded && hasChildren && (
        <div style={{ marginLeft: 40 }} className="flex flex-col gap-1">
          {subtask.children.map((child) => (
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

export default function SubtaskList({ taskId, subtasks = [], isEditMode = false, onChange }) {
  const [newTitle, setNewTitle] = useState('');

  const handleAddRoot = async () => {
    const title = newTitle.trim();
    if (!title) return;
    await createSubtask(taskId, { title, parent_id: null });
    setNewTitle('');
    onChange?.();
  };

  return (
    <div className="flex flex-col gap-2">
      {subtasks.map((subtask) => (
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
