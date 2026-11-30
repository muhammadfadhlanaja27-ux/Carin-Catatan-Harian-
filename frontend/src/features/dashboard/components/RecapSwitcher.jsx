import React from 'react';

export default function RecapSwitcher({ activePeriod, onSelectPeriod }) {
  const tabs = [
    { key: 'daily', label: 'Hari Ini' },
    { key: 'weekly', label: 'Minggu Ini' },
    { key: 'monthly', label: 'Bulan Ini' },
  ];

  return (
    <div
      role="tablist"
      aria-label="Rentang rekap jurnal"
      className="grid grid-cols-3 p-1 rounded-full bg-light-surface-container border border-light-outline-variant w-full sm:w-fit"
    >
      {tabs.map((tab) => {
        const isActive = activePeriod === tab.key;
        return (
          <button
            key={tab.key}
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectPeriod(tab.key)}
            className={`px-gutter-md py-2 rounded-full font-label text-label-md transition-colors duration-state-change text-center ${
              isActive
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
