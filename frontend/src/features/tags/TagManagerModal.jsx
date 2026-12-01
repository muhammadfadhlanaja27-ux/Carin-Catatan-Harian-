import React, { useState, useEffect } from 'react';
import { fetchTags, createTag, updateTag, deleteTag } from '../../services/api';
import Pagination from '../../components/Pagination';

export default function TagManagerModal({ isOpen, onClose, onTagsChanged }) {
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tagName, setTagName] = useState('');
  const [editingTag, setEditingTag] = useState(null); // { id, name }
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [paginationMeta, setPaginationMeta] = useState(null);

  const loadTags = async () => {
    setLoading(true);
    try {
      const res = await fetchTags({ page, per_page: perPage });
      setTags(res.data);
      setPaginationMeta(res.meta);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadTags();
      setTagName('');
      setEditingTag(null);
      setError(null);
    }
  }, [isOpen, page, perPage]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const name = tagName.trim();
    if (!name) return;

    setSubmitting(true);
    setError(null);
    try {
      if (editingTag) {
        await updateTag(editingTag.id, name);
      } else {
        await createTag(name);
      }
      setTagName('');
      setEditingTag(null);
      await loadTags();
      if (onTagsChanged) onTagsChanged();
    } catch (err) {
      setError(err.message || 'Terjadi kesalahan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (tag) => {
    setEditingTag(tag);
    setTagName(tag.name);
    setError(null);
  };

  const handleCancelEdit = () => {
    setEditingTag(null);
    setTagName('');
    setError(null);
  };

  const handleDelete = async (tag) => {
    const msg = tag.journals_count > 0 
      ? `Tag "${tag.name}" sedang digunakan oleh ${tag.journals_count} jurnal. Hapus tag ini? (Catatan jurnal tidak akan terhapus)`
      : `Hapus tag "${tag.name}"?`;
    
    if (!window.confirm(msg)) return;

    try {
      await deleteTag(tag.id);
      if (tags.length === 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      } else {
        await loadTags();
      }
      if (onTagsChanged) onTagsChanged();
    } catch (err) {
      alert(err.message || 'Gagal menghapus tag');
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div 
        className="bg-light-surface rounded-xl max-w-md w-full p-gutter-lg border border-light-outline-variant shadow-2xl flex flex-col gap-gutter-md animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-light-outline-variant/60 pb-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">Kelola Tag</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">Atur kategori jurnal harian Anda</p>
          </div>
          <button 
            type="button" 
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-light-surface-container-low text-light-on-surface-variant"
          >
            <span className="material-symbols-outlined text-title-md">close</span>
          </button>
        </header>

        {/* Form Input */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <input 
              type="text"
              required
              maxLength={50}
              placeholder="Nama tag baru..."
              value={tagName}
              onChange={(e) => setTagName(e.target.value)}
              className="flex-1 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0"
            />
            <button 
              type="submit"
              disabled={submitting || !tagName.trim()}
              className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container transition-colors disabled:opacity-50"
            >
              {editingTag ? 'Simpan' : 'Tambah'}
            </button>
            {editingTag && (
              <button 
                type="button"
                onClick={handleCancelEdit}
                className="px-3 py-2 rounded-md border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low"
              >
                Batal
              </button>
            )}
          </div>
          {error && <p className="text-urgent text-xs font-label">{error}</p>}
        </form>

        {/* Tag List */}
        <div className="flex-1 overflow-y-auto max-h-64 flex flex-col gap-1.5 pr-1">
          {loading ? (
            <p className="text-center py-4 text-light-on-surface-variant animate-pulse font-label text-label-sm">Memuat tag...</p>
          ) : tags.length === 0 ? (
            <div className="text-center py-8 text-light-on-surface-variant flex flex-col items-center gap-1 opacity-60">
              <span className="material-symbols-outlined text-headline-lg">label_off</span>
              <p className="font-body text-body-sm">Belum ada tag yang dibuat</p>
            </div>
          ) : (
            tags.map(tag => (
              <div 
                key={tag.id}
                className="flex items-center justify-between p-2.5 rounded-lg bg-light-surface-container-low border border-transparent hover:border-light-outline-variant transition-all"
              >
                <div className="flex flex-col min-w-0">
                  <span className="font-label text-label-md text-light-on-surface truncate">{tag.name}</span>
                  <span className="text-[10px] uppercase tracking-wider text-light-on-surface-variant font-bold">
                    {tag.journals_count || 0} jurnal
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button 
                    type="button"
                    onClick={() => handleEdit(tag)}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface transition-colors"
                    title="Ubah nama"
                  >
                    <span className="material-symbols-outlined text-body-md">edit</span>
                  </button>
                  <button 
                    type="button"
                    onClick={() => handleDelete(tag)}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-urgent-container hover:text-urgent transition-colors"
                    title="Hapus tag"
                  >
                    <span className="material-symbols-outlined text-body-md">delete</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {paginationMeta && paginationMeta.total > 5 && (
          <Pagination
            meta={paginationMeta}
            onPageChange={setPage}
            onPerPageChange={(val) => {
              setPerPage(val);
              setPage(1);
            }}
            perPageOptions={[5, 10, 20]}
          />
        )}

        <footer className="pt-2 flex justify-end">
          <button 
            type="button" 
            onClick={onClose}
            className="px-5 py-2 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low transition-colors"
          >
            Selesai
          </button>
        </footer>
      </div>
    </div>
  );
}
