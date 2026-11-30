import React, { useState } from 'react';

export default function JournalFilterBar({
  search,
  onSearchChange,
  activeTag,
  onTagChange,
  tags = [],
  from,
  onFromChange,
  to,
  onToChange,
  onResetFilters,
  onManageTags,
}) {
  const [showDateFilter, setShowDateFilter] = useState(false);

  const hasActiveFilters = Boolean(search || (activeTag && activeTag !== 'all') || from || to);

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
            placeholder="Cari aktivitas atau catatan..."
            className="w-full pl-10 pr-4 py-2.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-0"
          />
        </div>

        {/* Action button to toggle date filter */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDateFilter((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-light-outline-variant font-label text-label-sm transition-colors duration-state-change ${
              from || to
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
            }`}
          >
            <span className="material-symbols-outlined text-body-md">calendar_today</span>
            <span>{from || to ? 'Filter Tanggal Aktif' : 'Rentang Tanggal'}</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-xs text-light-on-surface-variant hover:text-urgent px-2 py-1 underline font-label"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Date Range Row */}
      {showDateFilter && (
        <div className="flex flex-wrap items-center gap-3 p-3 bg-light-surface-container-low rounded-xl border border-light-outline-variant">
          <label className="flex items-center gap-2 text-sm font-label text-light-on-surface">
            <span>Dari:</span>
            <input
              type="date"
              value={from}
              onChange={(e) => onFromChange(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-2.5 py-1 text-sm font-body"
            />
          </label>
          <label className="flex items-center gap-2 text-sm font-label text-light-on-surface">
            <span>Sampai:</span>
            <input
              type="date"
              value={to}
              onChange={(e) => onToChange(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-2.5 py-1 text-sm font-body"
            />
          </label>
        </div>
      )}

      {/* Tag Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
        <button
          type="button"
          onClick={() => onTagChange('all')}
          className={`px-3 py-1.5 rounded-full font-label text-label-sm shrink-0 transition-colors duration-state-change ${
            activeTag === 'all'
              ? 'bg-light-primary text-light-on-primary'
              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
          }`}
        >
          Semua
        </button>

        {tags.map((t) => {
          const isSelected = activeTag === t.slug || activeTag === t.name;
          return (
            <button
              key={t.id || t.slug}
              type="button"
              onClick={() => onTagChange(isSelected ? 'all' : t.slug || t.name)}
              className={`px-3 py-1.5 rounded-full font-label text-label-sm shrink-0 transition-colors duration-state-change ${
                isSelected
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {t.name}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onManageTags}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-label text-label-sm shrink-0 border border-dashed border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors"
        >
          <span className="material-symbols-outlined text-body-md">settings</span>
          <span>Atur Tag</span>
        </button>
      </div>
    </div>
  );
}
