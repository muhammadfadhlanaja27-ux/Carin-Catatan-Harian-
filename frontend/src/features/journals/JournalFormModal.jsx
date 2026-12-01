import React, { useState, useEffect, useRef } from 'react';
import {
  fetchJournal,
  createJournal,
  updateJournal,
  fetchActiveTasks,
  fetchTags,
  deleteJournalAttachment,
} from '../../services/api';
import { getTodayWibDateString } from '../../utils/date';

export default function JournalFormModal({ journalId, initialTaskId, initialActivityDate, onSaved, onCancel, isOpen, onClose }) {
  const isEdit = Boolean(journalId);

  // Mandatory fields
  const [activityDate, setActivityDate] = useState(initialActivityDate || getTodayWibDateString());
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [taskId, setTaskId] = useState(initialTaskId ? String(initialTaskId) : '');

  // Optional collapsible sections state (all closed by default)
  const [openKendala, setOpenKendala] = useState(false);
  const [openFoto, setOpenFoto] = useState(false);
  const [openTag, setOpenTag] = useState(false);

  // Optional fields
  const [issue, setIssue] = useState('');
  const [solution, setSolution] = useState('');

  // Attachments
  const [existingAttachments, setExistingAttachments] = useState([]);
  const [newFiles, setNewFiles] = useState([]); // Array of { file, previewUrl, caption }
  const fileInputRef = useRef(null);

  // Tags
  const [allTags, setAllTags] = useState([]);
  const [selectedTags, setSelectedTags] = useState([]); // Array of tag names or IDs
  const [newTagInput, setNewTagInput] = useState('');

  // Tasks for dropdown
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const todayWib = getTodayWibDateString();

  // Clear deadlineTime when deadlineDate changes to a past date
  useEffect(() => {
    if (activityDate && activityDate < getTodayWibDateString()) {
      // We don't have deadline time for journals, so skip
    }
  }, []);

  useEffect(() => {
    // Load active tasks & tags
    async function loadPrerequisites() {
      try {
        const [loadedTasks, loadedTags] = await Promise.all([
          fetchActiveTasks(),
          fetchTags({ all: true }),
        ]);
        setTasks(loadedTasks);
        setAllTags(loadedTags.data || []);
      } catch (err) {
        console.error('Error loading prerequisites:', err);
      }
    }
    loadPrerequisites();
  }, []);

  useEffect(() => {
    // If edit mode, load existing journal data
    if (isEdit && journalId) {
      async function loadExisting() {
        setLoading(true);
        try {
          const j = await fetchJournal(journalId);
          setActivityDate(j.activity_date);
          setTitle(j.title);
          setDescription(j.description);
          setTaskId(j.task_id ? String(j.task_id) : '');
          setIssue(j.issue || '');
          setSolution(j.solution || '');
          setExistingAttachments(j.attachments || []);
          setSelectedTags((j.tags || []).map((t) => t.name));

          // If there were issues/photos/tags, open their respective accordions
          if (j.issue || j.solution) setOpenKendala(true);
          if (j.attachments && j.attachments.length > 0) setOpenFoto(true);
          if (j.tags && j.tags.length > 0) setOpenTag(true);
        } catch (err) {
          setErrorMessage(err.message || 'Gagal memuat jurnal');
        } finally {
          setLoading(false);
        }
      }
      loadExisting();
    } else if (!isEdit) {
      // Reset form for new entry
      setActivityDate(getTodayWibDateString());
      setTitle('');
      setDescription('');
      setTaskId('');
      setIssue('');
      setSolution('');
      setExistingAttachments([]);
      setNewFiles([]);
      setSelectedTags([]);
      setOpenKendala(false);
      setOpenFoto(false);
      setOpenTag(false);
      setErrorMessage(null);
    }
  }, [journalId, isEdit, isOpen]);

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const added = files.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
      caption: '',
    }));

    setNewFiles((prev) => [...prev, ...added]);
    setOpenFoto(true);
    e.target.value = '';
  };

  const handleRemoveNewFile = (index) => {
    setNewFiles((prev) => {
      const copy = [...prev];
      URL.revokeObjectURL(copy[index].previewUrl);
      copy.splice(index, 1);
      return copy;
    });
  };

  const handleUpdateNewCaption = (index, caption) => {
    setNewFiles((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], caption };
      return copy;
    });
  };

  const handleDeleteExistingAttachment = async (attachmentId) => {
    if (!window.confirm('Hapus foto dokumentasi ini?')) return;
    try {
      await deleteJournalAttachment(attachmentId);
      setExistingAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
    } catch (err) {
      alert(err.message || 'Gagal menghapus lampiran');
    }
  };

  const toggleTag = (tagName) => {
    setSelectedTags((prev) =>
      prev.includes(tagName) ? prev.filter((t) => t !== tagName) : [...prev, tagName]
    );
  };

  const handleAddCustomTag = (e) => {
    if (e.key === 'Enter' || e.type === 'click') {
      e.preventDefault();
      const val = newTagInput.trim();
      if (val && !selectedTags.includes(val)) {
        setSelectedTags((prev) => [...prev, val]);
        if (!allTags.some((t) => t.name.toLowerCase() === val.toLowerCase())) {
          setAllTags((prev) => [...prev, { id: val, name: val, slug: val.toLowerCase() }]);
        }
        setNewTagInput('');
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('activity_date', activityDate);
      formData.append('title', title);
      formData.append('description', description);
      if (taskId) formData.append('task_id', taskId);
      if (issue) formData.append('issue', issue);
      if (solution) formData.append('solution', solution);

      selectedTags.forEach((tagName) => {
        formData.append('tags[]', tagName);
      });

      newFiles.forEach((item) => {
        formData.append('attachments[]', item.file);
        formData.append('captions[]', item.caption || '');
      });

      if (isEdit) {
        await updateJournal(journalId, formData);
      } else {
        await createJournal(formData);
      }

      onSaved(isEdit ? 'Jurnal berhasil diperbarui!' : 'Jurnal harian berhasil dicatat!');
      onClose();
    } catch (err) {
      console.error(err);
      setErrorMessage(err.message || 'Terjadi kesalahan saat menyimpan jurnal');
    } finally {
      setSubmitting(false);
    }
  };

  // Optional collapsible sections state (all closed by default)
  const [openKendala, setOpenKendala] = useState(false);
  const [openFoto, setOpenFoto] = useState(false);
  const [openTag, setOpenTag] = useState(false);

  // Optional fields
  const [issue, setIssue] = useState('');
  const [solution, setSolution] = useState('');

  // Attachments
  const [existingAttachments, setExistingAttachments] = useState([]);
  const [newFiles, setNewFiles] = useState([]); // Array of { file, previewUrl, caption }
  const fileInputRef = useRef(null);

  // Tags
  const [allTags, setAllTags] = useState([]);
  const [selectedTags, setSelectedTags] = useState([]); // Array of tag names or IDs
  const [newTagInput, setNewTagInput] = useState('');

  // Tasks for dropdown
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  // Mandatory fields
  const [activityDate, setActivityDate] = useState(initialActivityDate || getTodayWibDateString());
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [taskId, setTaskId] = useState(initialTaskId ? String(initialTaskId) : '');

  // Optional collapsible sections state (all closed by default)
  const [openKendala, setOpenKendala] = useState(false);
  const [openFoto, setOpenFoto] = useState(false);
  const [openTag, setOpenTag] = useState(false);

  // Optional fields
  const [issue, setIssue] = useState('');
  const [solution, setSolution] = useState('');

  // Attachments
  const [existingAttachments, setExistingAttachments] = useState([]);
  const [newFiles, setNewFiles] = useState([]); // Array of { file, previewUrl, caption }
  const fileInputRef = useRef(null);

  // Tags
  const [allTags, setAllTags] = useState([]);
  const [selectedTags, setSelectedTags] = useState([]); // Array of tag names or IDs
  const [newTagInput, setNewTagInput] = useState('');

  // Tasks for dropdown
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  useEffect(() => {
    // Load active tasks & tags
    async function loadPrerequisites() {
      try {
        const [loadedTasks, tagRes] = await Promise.all([
          fetchActiveTasks(),
          fetchTags({ all: true }),
        ]);
        setTasks(loadedTasks);
        setAllTags(tagRes.data || []);
      } catch (err) {
        console.error('Error loading prerequisites:', err);
      }
    }
    loadPrerequisites();
  }, [journalId, isEdit]); // Refetch when form opens or journal changes

  useEffect(() => {
    // If edit mode, load existing journal data
    if (isEdit) {
      async function loadExisting() {
        setLoading(true);
        try {
          const j = await fetchJournal(journalId);
          setActivityDate(j.activity_date);
          setTitle(j.title);
          setDescription(j.description);
          setTaskId(j.task_id ? String(j.task_id) : '');
          setIssue(j.issue || '');
          setSolution(j.solution || '');
          setExistingAttachments(j.attachments || []);
          setSelectedTags((j.tags || []).map((t) => t.name));

          // If there were issues/photos/tags, open their respective accordions
          if (j.issue || j.solution) setOpenKendala(true);
          if (j.attachments && j.attachments.length > 0) setOpenFoto(true);
          if (j.tags && j.tags.length > 0) setOpenTag(true);
        } catch (err) {
          setErrorMessage(err.message || 'Gagal memuat jurnal');
        } finally {
          setLoading(false);
        }
      }
      loadExisting();
    } else if (!isEdit) {
      // Reset form for new entry
      setActivityDate(getTodayWibDateString());
      setTitle('');
      setDescription('');
      setTaskId('');
      setIssue('');
      setSolution('');
      setExistingAttachments([]);
      setNewFiles([]);
      setSelectedTags([]);
      setOpenKendala(false);
      setOpenFoto(false);
      setOpenTag(false);
      setErrorMessage(null);
    }
  }, [journalId, isEdit, isOpen]);

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const added = files.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
      caption: '',
    }));

    setNewFiles((prev) => [...prev, ...added]);
    setOpenFoto(true);
    e.target.value = '';
  };

  const handleRemoveNewFile = (index) => {
    setNewFiles((prev) => {
      const copy = [...prev];
      URL.revokeObjectURL(copy[index].previewUrl);
      copy.splice(index, 1);
      return copy;
    });
  };

  const handleUpdateNewCaption = (index, caption) => {
    setNewFiles((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], caption };
      return copy;
    });
  };

  const handleDeleteExistingAttachment = async (attachmentId) => {
    if (!window.confirm('Hapus foto dokumentasi ini?')) return;
    try {
      await deleteJournalAttachment(attachmentId);
      setExistingAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
    } catch (err) {
      alert(err.message || 'Gagal menghapus lampiran');
    }
  };

  const toggleTag = (tagName) => {
    setSelectedTags((prev) =>
      prev.includes(tagName) ? prev.filter((t) => t !== tagName) : [...prev, tagName]
    );
  };

  const handleAddCustomTag = (e) => {
    if (e.key === 'Enter' || e.type === 'click') {
      e.preventDefault();
      const val = newTagInput.trim();
      if (val && !selectedTags.includes(val)) {
        setSelectedTags((prev) => [...prev, val]);
        if (!allTags.some((t) => t.name.toLowerCase() === val.toLowerCase())) {
          setAllTags((prev) => [...prev, { id: val, name: val, slug: val.toLowerCase() }]);
        }
        setNewTagInput('');
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('activity_date', activityDate);
      formData.append('title', title);
      formData.append('description', description);
      if (taskId) formData.append('task_id', taskId);
      if (issue) formData.append('issue', issue);
      if (solution) formData.append('solution', solution);

      selectedTags.forEach((tagName) => {
        formData.append('tags[]', tagName);
      });

      newFiles.forEach((item) => {
        formData.append('attachments[]', item.file);
        formData.append('captions[]', item.caption || '');
      });

      if (isEdit) {
        await updateJournal(journalId, formData);
      } else {
        await createJournal(formData);
      }

      onSaved(isEdit ? 'Jurnal berhasil diperbarui!' : 'Jurnal harian berhasil dicatat!');
      onClose();
    } catch (err) {
      console.error(err);
      setErrorMessage(err.message || 'Terjadi kesalahan saat menyimpan jurnal');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-light-surface rounded-xl max-w-lg w-full p-gutter-lg border border-light-outline-variant shadow-2xl flex flex-col gap-gutter-md animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between pb-1 border-b border-light-outline-variant/60">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {isEdit ? 'Edit Jurnal Harian' : 'Catat Jurnal Harian'}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Catat progres kerja hari ini dengan cepat
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-light-surface-container-low text-light-on-surface-variant"
          >
            <span className="material-symbols-outlined text-title-md">close</span>
          </button>
        </header>

        {errorMessage && (
          <div className="bg-light-error-container text-light-on-error-container px-3 py-2 rounded-md text-sm">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-sm">
          {/* Required Fields Card */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Tanggal Kegiatan <span className="text-urgent">*</span>
                </span>
                <input
                  type="date"
                  required
                  value={activityDate}
                  onChange={(e) => setActivityDate(e.target.value)}
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-0"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Tautkan ke Tugas (Opsional)
                </span>
                <select
                  value={taskId}
                  onChange={(e) => setTaskId(e.target.value)}
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-0"
                >
                  <option value="">Tidak ditautkan</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Judul Aktivitas <span className="text-urgent">*</span>
              </span>
              <input
                type="text"
                required
                maxLength={200}
                placeholder="Contoh: Integrasi API Presensi Harian"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-0"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Rincian Pekerjaan / Catatan <span className="text-urgent">*</span>
              </span>
              <textarea
                rows={4}
                required
                placeholder="Tuliskan ringkasan pekerjaan yang diselesaikan hari ini..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-0"
              ></textarea>
            </label>
          </section>

          {/* Collapsible Optional Sections */}
          <section className="flex flex-col gap-gutter-sm">
            {/* 1. Kendala & Solusi */}
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenKendala((prev) => !prev)}
                aria-expanded={openKendala}
                className="w-full px-gutter-lg py-3.5 flex items-center justify-between gap-3 text-left hover:bg-light-surface-container-low transition-colors duration-state-change"
              >
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-light-secondary text-headline-md">
                    build_circle
                  </span>
                  <span className="font-headline text-title-md text-light-on-surface">
                    Kendala & Solusi
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    (Opsional)
                  </span>
                </div>
                <span
                  className={`material-symbols-outlined text-light-on-surface-variant transition-transform duration-state-change ${
                    openKendala ? 'rotate-180' : ''
                  }`}
                >
                  expand_more
                </span>
              </button>

              {openKendala && (
                <div className="px-gutter-lg pb-gutter-lg pt-1 flex flex-col gap-gutter-sm border-t border-light-outline-variant">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Kendala yang ditemui
                    </span>
                    <input
                      type="text"
                      placeholder="Contoh: Respons API lambat saat memuat riwayat"
                      value={issue}
                      onChange={(e) => setIssue(e.target.value)}
                      className="w-full rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm focus:border-light-primary focus:ring-0"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Solusi yang diterapkan
                    </span>
                    <input
                      type="text"
                      placeholder="Contoh: Menambahkan paginasi dan caching lokal"
                      value={solution}
                      onChange={(e) => setSolution(e.target.value)}
                      className="w-full rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm focus:border-light-primary focus:ring-0"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* 2. Bukti Dokumentasi */}
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenFoto((prev) => !prev)}
                aria-expanded={openFoto}
                className="w-full px-gutter-lg py-3.5 flex items-center justify-between gap-3 text-left hover:bg-light-surface-container-low transition-colors duration-state-change"
              >
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-light-secondary text-headline-md">
                    add_photo_alternate
                  </span>
                  <span className="font-headline text-title-md text-light-on-surface">
                    Bukti Dokumentasi
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    ({existingAttachments.length + newFiles.length} foto)
                  </span>
                </div>
                <span
                  className={`material-symbols-outlined text-light-on-surface-variant transition-transform duration-state-change ${
                    openFoto ? 'rotate-180' : ''
                  }`}
                >
                  expand_more
                </span>
              </button>

              {openFoto && (
                <div className="px-gutter-lg pb-gutter-lg pt-3 flex flex-col gap-gutter-sm border-t border-light-outline-variant">
                  {/* Existing attachments in edit mode */}
                  {existingAttachments.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <p className="font-label text-label-sm text-light-on-surface-variant">
                        Foto Tersimpan:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                        {existingAttachments.map((att) => (
                          <div
                            key={att.id}
                            className="bg-light-surface-container-low rounded-lg p-2.5 flex items-center justify-between gap-3"
                          >
                            <img
                              src={att.file_url}
                              alt={att.caption || 'Lampiran'}
                              className="w-14 h-12 rounded-sm object-cover shrink-0 border border-light-outline-variant"
                            />
                            <p className="font-body text-body-sm text-light-on-surface truncate flex-1">
                              {att.caption || 'Tanpa keterangan'}
                            </p>
                            <button
                              type="button"
                              onClick={() => handleDeleteExistingAttachment(att.id)}
                              className="text-urgent hover:opacity-80 p-1"
                              title="Hapus foto"
                            >
                              <span className="material-symbols-outlined text-title-md">delete</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Newly added files */}
                {newFiles.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                    {newFiles.map((item, idx) => (
                      <div
                        key={idx}
                        className="bg-light-surface-container-low rounded-lg p-2.5 flex items-center gap-3"
                      >
                        <img
                          src={item.previewUrl}
                          alt="Preview"
                          className="w-14 h-12 rounded-sm object-cover shrink-0 border border-light-outline-variant"
                        />
                        <div className="flex-1 min-w-0">
                          <input
                            type="text"
                            placeholder="Keterangan foto..."
                            value={item.caption}
                            onChange={(e) => handleUpdateNewCaption(idx, e.target.value)}
                            className="w-full bg-transparent border-0 border-b border-light-outline-variant px-1 py-1 font-body text-body-sm focus:ring-0 focus:border-light-primary"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveNewFile(idx)}
                          className="text-light-on-surface-variant hover:text-urgent p-1"
                        >
                          <span className="material-symbols-outlined text-title-md">close</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  multiple
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 border border-dashed border-light-outline-variant rounded-lg py-2.5 font-label text-label-md text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-title-md">upload</span>
                  <span>Tambah Foto / Screenshot</span>
                </button>
              </div>
            )}

            {/* 3. Tag / Kategori */}
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenTag((prev) => !prev)}
                aria-expanded={openTag}
                className="w-full px-gutter-lg py-3.5 flex items-center justify-between gap-3 text-left hover:bg-light-surface-container-low transition-colors duration-state-change"
              >
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-light-secondary text-headline-md">
                    label
                  </span>
                  <span className="font-headline text-title-md text-light-on-surface">
                    Tag / Kategori
                  </span>
                  {selectedTags.length > 0 && (
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      ({selectedTags.length} dipilih)
                    </span>
                  )}
                </div>
                <span
                  className={`material-symbols-outlined text-light-on-surface-variant transition-transform duration-state-change ${
                    openTag ? 'rotate-180' : ''
                  }`}
                >
                  expand_more
                </span>
              </button>

              {openTag && (
                <div className="px-gutter-lg pb-gutter-lg pt-3 flex flex-col gap-3 border-t border-light-outline-variant">
                  <div className="flex flex-wrap gap-2">
                    {allTags.map((tag) => {
                      const isSelected = selectedTags.includes(tag.name);
                      return (
                        <button
                          key={tag.id || tag.name}
                          type="button"
                          onClick={() => toggleTag(tag.name)}
                          className={`px-3.5 py-1.5 rounded-full border border-light-outline-variant font-label text-label-sm transition-colors duration-state-change ${
                            isSelected
                              ? 'bg-light-primary text-light-on-primary'
                              : 'bg-light-surface text-light-on-surface hover:bg-light-surface-container-low'
                          }`}
                        >
                          {tag.name}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 max-w-sm pt-1">
                    <input
                      type="text"
                      placeholder="Tambah tag baru..."
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      onKeyDown={handleAddCustomTag}
                      className="flex-1 rounded-md border border-light-outline-variant bg-light-surface px-3 py-1.5 font-body text-body-sm focus:border-light-primary focus:ring-0"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTag}
                      className="px-3 py-1.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                    >
                      Tambah
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Submit Actions */}
          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="px-gutter-lg py-3 rounded-full border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-xl py-3 rounded-full font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-title-md">check</span>
              <span>{submitting ? 'Menyimpan...' : 'Simpan Jurnal'}</: 'Simpan Jurnal'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}