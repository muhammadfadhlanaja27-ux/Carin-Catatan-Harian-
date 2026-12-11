import React, { useState } from 'react';
import Collapse from '../../../components/motion/Collapse';
import ImageLightbox from '../../../components/ui/ImageLightbox';
import { formatFullDateIndo } from '../../../utils/date';
import { isImageUrl, thumbUrl } from '../../../utils/file';
import RichNote from '../../../components/RichNote';

export default function JournalCard({ journal, onEdit, onDelete, onOpenDetail }) {
  const [showIssue, setShowIssue] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);

  const hasIssueOrSolution = Boolean(journal.issue || journal.solution);
  const attachments = journal.attachments || [];
  const tags = journal.tags || [];

  return (
    <>
      <article
        onClick={() => onOpenDetail?.(journal)}
        className="cursor-pointer bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-sm transition-colors duration-state-change hover:border-light-outline"
      >
      <header className="flex items-start justify-between gap-2">
        <div>
          <p className="font-label text-label-sm text-light-on-surface-variant">
            {formatFullDateIndo(journal.activity_date)}
          </p>
          <h2 className="font-headline text-title-md text-light-on-surface mt-0.5">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onOpenDetail?.(journal);
              }}
              className="text-left rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-light-primary/40"
            >
              {journal.title}
            </button>
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onEdit(journal);
            }}
            className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change"
            title="Edit jurnal"
          >
            <span className="material-symbols-outlined text-title-md">edit</span>
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onDelete(journal);
            }}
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
      <RichNote
        value={journal.description}
        className="font-body text-body-md text-light-on-surface-variant text-pretty"
      />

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
            onClick={(event) => {
              event.stopPropagation();
              setShowIssue((prev) => !prev);
            }}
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

          <Collapse open={showIssue}>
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
          </Collapse>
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
              <button
                key={att.id}
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  if (isImageUrl(att.file_url)) {
                    setSelectedImage(att);
                  } else {
                    const a = document.createElement('a');
                    a.href = att.file_url;
                    a.download = '';
                    a.click();
                  }
                }}
                className="cursor-pointer group relative rounded-sm overflow-hidden border border-light-outline-variant"
                title={att.caption || 'Klik untuk perbesar'}
                aria-label={`Perbesar ${att.caption || 'bukti dokumentasi'}`}
              >
                {isImageUrl(att.file_url) ? (
                  <img
                    src={thumbUrl(att.file_url)}
                    alt={att.caption || 'Bukti dokumentasi'}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      const el = e.currentTarget;
                      if (!el.dataset.fallback) {
                        el.dataset.fallback = '1';
                        el.src = att.file_url;
                      }
                    }}
                    className="w-16 h-12 object-cover transition-transform duration-state-change group-hover:scale-105"
                  />
                ) : (
                  <span className="w-16 h-12 flex items-center justify-center bg-light-surface-container-low text-light-on-surface-variant">
                    <span className="material-symbols-outlined">link</span>
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      </article>

      {/* Image Preview Modal */}
      <ImageLightbox image={selectedImage} onClose={() => setSelectedImage(null)} />
    </>
  );
}
