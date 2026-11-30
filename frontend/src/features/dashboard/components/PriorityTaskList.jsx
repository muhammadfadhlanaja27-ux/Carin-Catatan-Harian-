import React from 'react';
import TaskCard from './TaskCard';

export default function PriorityTaskList({ tasks = [], onToggleDone, onRecordProgress }) {
  return (
    <section className="flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-md text-light-on-surface">Tugas Mendekati Deadline</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Diurutkan otomatis berdasarkan sisa waktu
          </p>
        </div>
        <a
          href="#jurnal-tugas"
          className="inline-flex items-center gap-1 font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface"
        >
          <span>Semua</span>
          <span className="material-symbols-outlined text-title-md">arrow_forward</span>
        </a>
      </div>

      {tasks.length === 0 ? (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg text-center flex flex-col items-center justify-center gap-2">
          <span className="material-symbols-outlined text-headline-lg text-light-on-surface-variant">
            task_alt
          </span>
          <p className="font-headline text-title-md text-light-on-surface">Tidak ada tugas aktif</p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Semua tugas telah diselesaikan atau belum ada tugas yang dibuat.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-sm">
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onToggleDone={onToggleDone}
              onRecordProgress={onRecordProgress}
            />
          ))}
        </div>
      )}
    </section>
  );
}
