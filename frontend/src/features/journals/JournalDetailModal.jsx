import React, { useEffect, useState } from 'react';
import ModalShell from '../../components/motion/ModalShell';
import ImageLightbox from '../../components/ui/ImageLightbox';
import {
  downloadJournalAttachment,
  getJournalAttachmentFileUrl,
} from '../../services/api';
import { formatActivityDateGroup, formatFullDateIndo, formatTimeWib } from '../../utils/date';
import RichNote from '../../components/RichNote';
import { buildAttachmentFileName, isImageUrl, thumbUrl } from '../../utils/file';

const TASK_STATUS_LABELS = {
  todo: 'Belum dimulai',
  in_progress: 'Sedang dikerjakan',
  done: 'Selesai',
};

export default function JournalDetailModal({ journal, isOpen, onClose, onEdit }) {
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [failedPhotos, setFailedPhotos] = useState(() => new Set());
  const [downloadError, setDownloadError] = useState('');

  useEffect(() => {
    setSelectedPhoto(null);
    setFailedPhotos(new Set());
    setDownloadError('');
  }, [journal?.id, isOpen]);

  if (!journal) return null;

  const attachments = journal.attachments || [];
  const tags = journal.tags || [];
  const task = journal.task;
  const hasIssueOrSolution = Boolean(journal.issue || journal.solution);
  const recordedAt = journal.created_at
    ? `${formatActivityDateGroup(journal.created_at)} · ${formatTimeWib(journal.created_at)}`
    : '';

  const handleDownloadPhoto = (attachmentId, fileName) => {
    setDownloadError('');
    downloadJournalAttachment(attachmentId, fileName).catch(() =>
      setDownloadError('Gagal mengunduh foto. Coba lagi.')
    );
  };

  const markPhotoFailed = (attachmentId) => {
    setFailedPhotos((previous) => new Set(previous).add(attachmentId));
  };

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        className="max-w-2xl max-h-[calc(100vh-2rem)] supports-[height:100dvh]:max-h-[calc(100dvh-2rem)]"
        labelledBy="journal-detail-title"
        closeOnEscape={!selectedPhoto}
      >
        <header className="flex items-center justify-between gap-gutter-sm pb-1 border-b border-light-outline-variant/60">
          <div className="min-w-0">
            <h2 id="journal-detail-title" className="font-headline text-headline-md text-light-on-surface">
              Detail Jurnal
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Rincian catatan harian dan dokumentasi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail jurnal"
            className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center hover:bg-light-surface-container-low text-light-on-surface-variant"
          >
            <span className="material-symbols-outlined text-title-md">close</span>
          </button>
        </header>

        <div className="min-h-0 flex flex-col gap-gutter-sm overflow-y-auto">
          <div className="flex flex-wrap items-center gap-x-gutter-md gap-y-1 font-body text-body-sm text-light-on-surface-variant">
            <span className="inline-flex items-center gap-1">
              <span className="material-symbols-outlined text-body-md">calendar_today</span>
              {formatFullDateIndo(journal.activity_date)}
            </span>
            {recordedAt && (
              <span className="inline-flex items-center gap-1">
                <span className="material-symbols-outlined text-body-md">schedule</span>
                Dicatat {recordedAt}
              </span>
            )}
          </div>

          <h3 className="font-headline text-title-lg text-light-on-surface">{journal.title}</h3>

          {journal.description && (
            <RichNote
              value={journal.description}
              className="font-body text-body-md text-light-on-surface-variant text-pretty"
            />
          )}

          {task && (
            <div className="flex items-center gap-1.5 text-xs text-light-secondary font-medium">
              <span className="material-symbols-outlined text-body-sm">assignment</span>
              <span className="truncate">Tugas: {task.title}</span>
              {task.status && (
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm">
                  {TASK_STATUS_LABELS[task.status] || task.status}
                </span>
              )}
            </div>
          )}

          {tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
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

          {hasIssueOrSolution && (
            <section className="bg-light-surface-container-low rounded-lg p-gutter-sm border border-light-outline-variant/50 flex flex-col gap-1.5 font-body text-body-sm text-light-on-surface-variant">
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
            </section>
          )}

          {attachments.length > 0 && (
            <section className="border-t border-light-outline-variant/60 pt-gutter-sm">
              <p className="font-label text-label-md text-light-on-surface mb-2">
                {attachments.length} bukti dokumentasi
              </p>
              {downloadError && (
                <p
                  role="alert"
                  className="mb-2 px-3 py-2 rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-sm"
                >
                  {downloadError}
                </p>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {attachments.map((attachment) => {
                  const fullUrl = getJournalAttachmentFileUrl(attachment.id);
                  const photoUrl = isImageUrl(attachment.file_path)
                    ? thumbUrl(
                        attachment.file_path.startsWith('http')
                          ? attachment.file_path
                          : '/storage/' + attachment.file_path,
                      )
                    : fullUrl;
                  const photoFailed = failedPhotos.has(attachment.id);
                  const fileName = buildAttachmentFileName(
                    'jurnal',
                    journal.title,
                    attachment.id,
                    attachment.file_path,
                    journal.activity_date
                  );

                  return (
                    <div key={attachment.id} className="relative group">
                      {photoFailed ? (
                        <div
                          role="alert"
                          className="w-full aspect-video rounded-md border border-light-outline-variant bg-light-surface-container-low flex flex-col items-center justify-center gap-1 text-light-on-surface-variant"
                        >
                          <span className="material-symbols-outlined text-title-md">broken_image</span>
                          <span className="font-body text-body-sm">Gagal dimuat</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedPhoto({
                              attachmentId: attachment.id,
                              file_url: fullUrl,
                              fileName,
                              caption: attachment.caption || 'Bukti Dokumentasi',
                            })
                          }
                          title={attachment.caption || 'Klik untuk memperbesar'}
                          aria-label={`Perbesar ${attachment.caption || 'bukti dokumentasi'}`}
                          className="block w-full cursor-pointer rounded-md overflow-hidden border border-light-outline-variant"
                        >
                          <img
                            src={photoUrl}
                            alt={attachment.caption || 'Bukti dokumentasi jurnal'}
                            loading="lazy"
                            decoding="async"
                            onError={(e) => {
                              const el = e.currentTarget;
                              if (el.dataset.fb !== '1') {
                                el.dataset.fb = '1';
                                el.src = fullUrl;
                              } else {
                                markPhotoFailed(attachment.id);
                              }
                            }}
                            className="w-full aspect-video object-cover"
                          />
                        </button>
                      )}
                      {!photoFailed && (
                        <button
                          type="button"
                          onClick={() => handleDownloadPhoto(attachment.id, fileName)}
                          aria-label="Unduh foto"
                          title="Unduh foto"
                          className="absolute top-1.5 right-1.5 w-10 h-10 sm:w-8 sm:h-8 rounded-full flex items-center justify-center bg-light-primary/85 text-light-on-primary hover:bg-light-primary transition-colors duration-state-change"
                        >
                          <span className="material-symbols-outlined text-body-md">download</span>
                        </button>
                      )}
                      {attachment.caption && (
                        <p className="mt-1 font-body text-body-sm text-light-on-surface-variant truncate">
                          {attachment.caption}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant/60">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low transition-colors"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit?.(journal);
            }}
            className="inline-flex items-center gap-1 px-5 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container transition-colors"
          >
            <span className="material-symbols-outlined text-body-md">edit</span>
            Edit
          </button>
        </div>
      </ModalShell>

      <ImageLightbox
        image={selectedPhoto}
        onClose={() => setSelectedPhoto(null)}
        onDownload={
          selectedPhoto
            ? () => handleDownloadPhoto(selectedPhoto.attachmentId, selectedPhoto.fileName)
            : undefined
        }
      />
    </>
  );
}
