import React from 'react';

export default function TaskFilterBar({
  status,
  onStatusChange,
  urgency,
  onUrgencyChange,
  search,
  onSearchChange,
  onOpenCreateModal,
}) {
  const statusOptions = [
    { key: 'all', label: 'Semua' },
    { key: 'todo', label: 'Todo' },
    { key: 'in_progress', label: 'In Progress' },
    { key: 'done', label: 'Done' },
  ];

  const urgencyOptions = [
    { key: 'all', label: 'Semua Urgensi' },
    { key: 'urgent', label: 'Mendesak' },
    { key: 'soon', label: 'Segera' },
    { key: 'scheduled', label: 'Terjadwal' },
  ];

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="flex flex-col sm:flex-row gap-gutter-sm sm:items-center sm:justify-between">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant text-title-md">
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari tugas atau deskripsi..."
            className="w-full pl-10 pr-4 py-2.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-0"
          />
        </div>

        <button
          type="button"
          onClick={onOpenCreateModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors duration-state-change shadow-sm shrink-0"
        >
          <span className="material-symbols-outlined text-title-md">add</span>
          <span>Tambah Tugas</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {statusOptions.map((opt) => {
            const isSelected = (status || 'all') === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onStatusChange(opt.key)}
                className={`px-3 py-1.5 rounded-full font-label text-label-sm shrink-0 transition-colors duration-state-change ${
                  isSelected
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Urgency Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {urgencyOptions.map((opt) => {
            const isSelected = (urgency || 'all') === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onUrgencyChange(opt.key)}
                className={`px-2.5 py-1 rounded-full font-label text-xs shrink-0 transition-colors duration-state-change ${
                  isSelected
                    ? 'bg-light-secondary text-light-on-secondary'
                    : 'bg-light-surface-container-low text-light-on-secondary-container hover:bg-light-surface-container'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
