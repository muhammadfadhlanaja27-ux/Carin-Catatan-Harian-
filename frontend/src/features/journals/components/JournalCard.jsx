import React, { useState } from 'react';
import { formatFullDateIndo } from '../../../utils/date';

export default function JournalCard({ journal, onEdit, onDelete }) {
  const [showIssue, setShowIssue] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);

  const hasIssueOrSolution = Boolean(journal.issue || journal.solution);
  const attachments = journal.attachments || [];
  const tags = journal.tags || [];

  return (
    <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-sm transition-all duration-state-change hover:border-light-outline">
      <header className="flex items-start justify-between gap-2">
        <div>
          <p className="font-label text-label-sm text-light-on-surface-variant">
            {formatFullDateIndo(journal.activity_date)}
          </p>
          <h2 className="font-headline text-title-md text-light-on-surface mt-0.5">
            {journal.title}
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onEdit(journal)}
            className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change"
            title="Edit jurnal"
          >
            <span className="material-symbols-outlined text-title-md">edit</span>
          </button>
          <button
            type="button"
            onClick={() => onDelete(journal)}
            className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant hover:text-urgent hover:bg-light-surface-container-low transition-colors duration-state-change"
            title="Hapus jurnal"
          >
            <span className="material-symbols-outlined text-title-md">delete</span>
          </button>
        </div>
      </header>

      {/* Task Link Badge */}
      {journal.task && (
        <div className="flex items-center gap-1.5 text-xs text-light-secondary font-medium">
          <span className="material-symbols-outlined text-body-sm">assignment</span>
          <span className="truncate">Tugas: {journal.task.title}</span>
        </div>
      )}

      {/* Description */}
      <p className="font-body text-body-md text-light-on-surface-variant text-pretty whitespace-pre-line">
        {journal.description}
      </p>

      {/* Tags */}
      {tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {tags.map((tag) => (
            <span
              key={tag.id || tag.name}
              className="px-2.5 py-0.5 rounded-full bg-scheduled-container text-on-scheduled-container font-label text-label-sm"
            >
              {tag.name}
            </span>
          ))}
        </div>
      )}

      {/* Issue & Solution Collapsible Card */}
      {hasIssueOrSolution && (
        <div className="bg-light-surface-container-low rounded-lg p-3 flex flex-col gap-1 border border-light-outline-variant/50">
          <button
            type="button"
            onClick={() => setShowIssue((prev) => !prev)}
            className="flex items-center justify-between font-label text-label-sm text-light-on-secondary-container"
          >
            <span className="flex items-center gap-1">
              <span className="material-symbols-outlined text-body-md">build_circle</span>
              <span>Kendala &amp; Solusi</span>
            </span>
            <span
              className={`material-symbols-outlined text-body-md transition-transform duration-state-change ${
                showIssue ? 'rotate-180' : ''
              }`}
            >
              expand_more
            </span>
          </button>

          {showIssue && (
            <div className="pt-2 flex flex-col gap-1.5 border-t border-light-outline-variant/60 font-body text-body-sm text-light-on-surface-variant">
              {journal.issue && (
                <p>
                  <strong className="text-light-on-surface">Kendala:</strong> {journal.issue}
                </p>
              )}
              {journal.solution && (
                <p>
                  <strong className="text-light-on-surface">Solusi:</strong> {journal.solution}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Documentation Attachments */}
      {attachments.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-1">
          <p className="font-label text-label-sm text-light-on-surface-variant">
            {attachments.length} bukti dokumentasi:
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {attachments.map((att) => (
              <div
                key={att.id}
                onClick={() => setSelectedImage(att)}
                className="cursor-pointer group relative rounded-sm overflow-hidden border border-light-outline-variant"
                title={att.caption || 'Klik untuk perbesar'}
              >
                <img
                  src={att.file_url}
                  alt={att.caption || 'Bukti dokumentasi'}
                  className="w-16 h-12 object-cover transition-transform duration-state-change group-hover:scale-105"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Image Preview Modal */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setSelectedImage(null)}
        >
          <div
            className="bg-light-surface rounded-xl max-w-lg w-full p-4 flex flex-col gap-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="font-headline text-title-md text-light-on-surface truncate">
                {selectedImage.caption || 'Bukti Dokumentasi'}
              </p>
              <button
                type="button"
                onClick={() => setSelectedImage(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <img
              src={selectedImage.file_url}
              alt={selectedImage.caption || 'Preview'}
              className="max-h-96 w-full object-contain rounded-lg bg-light-surface-container-low"
            />
            {selectedImage.caption && (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {selectedImage.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
