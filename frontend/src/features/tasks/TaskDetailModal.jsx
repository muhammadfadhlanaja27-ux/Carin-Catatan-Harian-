import React, { useState, useEffect } from 'react';
import ModalShell from '../../components/motion/ModalShell';
import SubtaskList from './components/SubtaskList';
import TaskActivityTimeline from './components/TaskActivityTimeline';
import ImageLightbox from '../../components/ui/ImageLightbox';
import RichNote from '../../components/RichNote';
import {
  fetchSubtasks,
  fetchTask,
  downloadTaskAttachment,
  getTaskAttachmentFileUrl,
} from '../../services/api';
import { formatFullDateIndo } from '../../utils/date';
import { buildAttachmentFileName } from '../../utils/file';

const STATUS_LABELS = {
  todo: 'Belum Dimulai (Todo)',
  in_progress: 'Sedang Dikerjakan (In Progress)',
  done: 'Selesai (Done)',
};

const PRIORITY_LABELS = {
  high: 'Tinggi',
  medium: 'Sedang',
  low: 'Rendah',
};

export default function TaskDetailModal({ task, isOpen, onClose, onEdit, onChanged }) {
  const [subtasks, setSubtasks] = useState([]);
  const [loadingSubtasks, setLoadingSubtasks] = useState(false);
  const [detail, setDetail] = useState(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [failedPhotos, setFailedPhotos] = useState(() => new Set());
  const [downloadError, setDownloadError] = useState('');

  const loadSubtasks = async () => {
    if (!task?.id) {
      setSubtasks([]);
      return;
    }
    setLoadingSubtasks(true);
    try {
      setSubtasks(await fetchSubtasks(task.id));
    } catch (err) {
      console.error(err);
      setSubtasks([]);
    } finally {
      setLoadingSubtasks(false);
    }
  };

  useEffect(() => {
    setDetail(null);
    setSelectedPhoto(null);
    setFailedPhotos(new Set());
    setDownloadError('');
    if (!isOpen || !task?.id) return undefined;

    loadSubtasks();

    let active = true;
    fetchTask(task.id)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((err) => console.error(err));

    return () => {
      active = false;
    };
  }, [task?.id, isOpen]);

  const handleSubtaskChange = () => {
    loadSubtasks();
    onChanged?.();
  };

  const handleDownloadPhoto = (photo) => {
    setDownloadError('');
    downloadTaskAttachment(photo.attachmentId, photo.fileName).catch(() =>
      setDownloadError('Gagal mengunduh foto. Coba lagi.')
    );
  };

  const markPhotoFailed = (attachmentId) => {
    setFailedPhotos((previous) => new Set(previous).add(attachmentId));
  };

  if (!task) return null;

  const linkedPhotos = (detail?.journals || []).flatMap((journal) =>
    (journal.attachments || []).map((attachment) => ({ attachment, journal }))
  );

  const isDone = task.status === 'done';
  const subtasksTotal = task.subtasks_total || 0;
  const subtasksCompleted = task.subtasks_completed || 0;
  const subtasksProgress = subtasksTotal > 0 ? Math.round((subtasksCompleted / subtasksTotal) * 100) : 0;

  return (
    <>
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      className="max-w-md max-h-[calc(100vh-2rem)] supports-[height:100dvh]:max-h-[calc(100dvh-2rem)]"
      labelledBy="task-detail-title"
      closeOnEscape={!selectedPhoto}
    >
      <header className="flex items-center justify-between pb-1 border-b border-light-outline-variant/60">
        <div className="min-w-0">
          <h2 id="task-detail-title" className="font-headline text-headline-md text-light-on-surface">
            Detail Tugas
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Rincian deadline, status, dan checklist
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center hover:bg-light-surface-container-low text-light-on-surface-variant"
        >
          <span className="material-symbols-outlined text-title-md">close</span>
        </button>
      </header>

      <div className="min-h-0 flex flex-col gap-gutter-sm overflow-y-auto">
        <h3
          className={`font-headline text-title-md text-light-on-surface ${
            isDone ? 'line-through text-light-on-surface-variant' : ''
          }`}
        >
          {task.title}
        </h3>

        {task.description && (
          <RichNote
            value={task.description}
            className="font-body text-body-sm text-light-on-surface-variant"
          />
        )}

        <div className="flex flex-wrap gap-1.5">
          <span
            className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
              isDone
                ? 'bg-success-container text-on-success-container'
                : 'bg-light-surface-container text-light-on-surface'
            }`}
          >
            {STATUS_LABELS[task.status] || task.status}
          </span>
          {!isDone && (
            <span
              className={`px-2.5 py-0.5 rounded-full font-label text-label-sm tabular-nums ${
                task.urgency === 'urgent'
                  ? 'bg-urgent-container text-on-urgent-container'
                  : task.urgency === 'soon'
                    ? 'bg-soon-container text-on-soon-container'
                    : 'bg-scheduled-container text-on-scheduled-container'
              }`}
            >
              {task.urgency_label || task.urgency}
            </span>
          )}
          <span className="px-2.5 py-0.5 rounded-full font-label text-label-sm bg-light-surface-container text-light-on-surface">
            Prioritas {PRIORITY_LABELS[task.priority] || task.priority}
          </span>
          {task.recurrence_label && (
            <span className="px-2.5 py-0.5 rounded-full font-label text-label-sm bg-light-surface-container-low text-light-secondary inline-flex items-center gap-1">
              <span className="material-symbols-outlined text-body-md">repeat</span>
              {task.recurrence_label}
            </span>
          )}
        </div>

        <dl className="flex flex-col gap-1 font-body text-body-sm text-light-on-surface-variant border-t border-light-outline-variant/60 pt-gutter-sm">
          <div className="flex justify-between gap-2">
            <dt>Deadline</dt>
            <dd className="text-light-on-surface text-right tabular-nums">
              {task.deadline_date
                ? `${formatFullDateIndo(task.deadline_date)}${task.deadline_time ? `, ${task.deadline_time} WIB` : ''}`
                : 'Tanpa batas deadline'}
            </dd>
          </div>
          {task.recurrence_end_date && (
            <div className="flex justify-between gap-2">
              <dt>Perulangan berakhir</dt>
              <dd className="text-light-on-surface text-right tabular-nums">
                {formatFullDateIndo(task.recurrence_end_date)}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <dt>Jurnal terhubung</dt>
            <dd className="text-light-on-surface text-right tabular-nums">
              {task.journals_count || 0}
            </dd>
          </div>
        </dl>

        {subtasksTotal > 0 && (
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 rounded-full bg-light-surface-container overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-state-change ${
                  subtasksProgress === 100 ? 'bg-success' : 'bg-light-primary'
                }`}
                style={{ width: `${subtasksProgress}%` }}
              />
            </div>
            <span className="tabular-nums font-label text-label-sm text-light-on-surface-variant">
              {subtasksCompleted}/{subtasksTotal} · {subtasksProgress}%
            </span>
          </div>
        )}

        <fieldset className="border-t border-light-outline-variant/60 pt-gutter-sm">
          <legend className="font-label text-label-md text-light-on-surface mb-2">Checklist</legend>
          {loadingSubtasks ? (
            <p className="font-body text-body-sm text-light-on-surface-variant">Memuat checklist...</p>
          ) : subtasks.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Belum ada checklist pada tugas ini.
            </p>
          ) : (
            <SubtaskList taskId={task.id} subtasks={subtasks} isEditMode={false} onChange={handleSubtaskChange} />
          )}
        </fieldset>

        {linkedPhotos.length > 0 && (
          <section className="border-t border-light-outline-variant/60 pt-gutter-sm">
            <p className="font-label text-label-md text-light-on-surface mb-2">
              {linkedPhotos.length} foto terkait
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
              {linkedPhotos.map(({ attachment, journal }) => {
                const photoUrl = getTaskAttachmentFileUrl(attachment.id);
                const photoFailed = failedPhotos.has(attachment.id);
                const fileName = buildAttachmentFileName(
                  'tugas',
                  task.title,
                  attachment.id,
                  attachment.file_path,
                  journal?.activity_date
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
                            file_url: photoUrl,
                            fileName,
                            caption: attachment.caption || 'Foto Terkait',
                          })
                        }
                        title={attachment.caption || 'Klik untuk memperbesar'}
                        aria-label={`Perbesar ${attachment.caption || 'foto terkait'}`}
                        className="block w-full cursor-pointer rounded-md overflow-hidden border border-light-outline-variant"
                      >
                        <img
                          src={photoUrl}
                          alt={attachment.caption || 'Foto terkait tugas'}
                          loading="lazy"
                          decoding="async"
                          onError={() => markPhotoFailed(attachment.id)}
                          className="w-full aspect-video object-cover"
                        />
                      </button>
                    )}
                    {!photoFailed && (
                      <button
                        type="button"
                        onClick={() =>
                          handleDownloadPhoto({ attachmentId: attachment.id, fileName })
                        }
                        aria-label="Unduh foto"
                        title="Unduh foto"
                        className="absolute top-1.5 right-1.5 w-10 h-10 sm:w-8 sm:h-8 rounded-full flex items-center justify-center bg-light-primary/85 text-light-on-primary hover:bg-light-primary transition-colors duration-state-change"
                      >
                        <span className="material-symbols-outlined text-body-md">download</span>
                      </button>
                    )}
                    {(attachment.caption || journal?.title) && (
                      <p className="mt-1 font-body text-body-sm text-light-on-surface-variant truncate">
                        {attachment.caption || journal.title}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <TaskActivityTimeline taskId={task.id} onChanged={onChanged} />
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
          onClick={() => onEdit?.(task)}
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
      onDownload={selectedPhoto ? () => handleDownloadPhoto(selectedPhoto) : undefined}
    />
    </>
  );
}
