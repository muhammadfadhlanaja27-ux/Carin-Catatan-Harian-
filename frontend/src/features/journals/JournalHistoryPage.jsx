import React, { useState, useEffect } from 'react';
import { fetchJournals, deleteJournal, fetchTags } from '../../services/api';
import JournalFilterBar from './components/JournalFilterBar';
import JournalCard from './components/JournalCard';
import JournalDetailModal from './JournalDetailModal';
import TaskListView from '../tasks/TaskListView';
import TagManagerModal from '../tags/TagManagerModal';
import Pagination from '../../components/Pagination';
import { useStaggerReveal } from '../../hooks/useStaggerReveal';

export default function JournalHistoryPage({
  initialSubtab = 'jurnal',
  onNavigateToCreate,
  onEditJournal,
  showToast,
}) {
  const [subtab, setSubtab] = useState(initialSubtab);

  const [journals, setJournals] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isTagModalOpen, setTagModalOpen] = useState(false);
  const [detailJournal, setDetailJournal] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  // Pagination
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [paginationMeta, setPaginationMeta] = useState(null);
  const staggerRef = useStaggerReveal(
    `${subtab}-${search}-${activeTag}-${from}-${to}-${page}-${perPage}-${loading ? 'loading' : 'ready'}-${journals.length}`
  );

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [journalRes, tagRes] = await Promise.all([
        fetchJournals({ search, tag: activeTag, from, to, page, per_page: perPage }),
        fetchTags({ all: true }),
      ]);
      setJournals(journalRes.data);
      setPaginationMeta(journalRes.meta);
      setTags(tagRes.data);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Gagal memuat riwayat jurnal');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (subtab === 'jurnal') {
      const timer = setTimeout(() => {
        loadData();
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [subtab, search, activeTag, from, to, page, perPage]);

  const handleDeleteJournal = async (journal) => {
    if (!window.confirm(`Hapus jurnal "${journal.title}"?`)) return;

    try {
      await deleteJournal(journal.id);
      showToast('Jurnal harian berhasil dihapus');
      if (journals.length === 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      } else {
        loadData();
      }
    } catch (err) {
      alert(err.message || 'Gagal menghapus jurnal');
    }
  };

  const handleSearchChange = (val) => {
    setSearch(val);
    setPage(1);
  };

  const handleTagChange = (val) => {
    setActiveTag(val);
    setPage(1);
  };

  const handleFromChange = (val) => {
    setFrom(val);
    setPage(1);
  };

  const handleToChange = (val) => {
    setTo(val);
    setPage(1);
  };

  const handlePerPageChange = (val) => {
    setPerPage(val);
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearch('');
    setActiveTag('all');
    setFrom('');
    setTo('');
    setPage(1);
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Top Header & Sub-view Switcher */}
      <header className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between pb-gutter-xs">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Jurnal &amp; Tugas</h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {subtab === 'jurnal'
              ? 'Riwayat logbook harian dan dokumentasi aktivitas PKL'
              : 'Daftar tugas, batas waktu, dan pemantauan prioritas'}
          </p>
        </div>

        {/* Sub-view Switcher Pills */}
        <div
          role="tablist"
          aria-label="Pilih tampilan"
          className="inline-flex p-1 rounded-full bg-light-surface-container border border-light-outline-variant w-fit shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subtab === 'jurnal'}
            onClick={() => setSubtab('jurnal')}
            className={`px-gutter-md py-1.5 rounded-full font-label text-label-md transition-colors duration-state-change ${
              subtab === 'jurnal'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Riwayat Jurnal
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subtab === 'tugas'}
            onClick={() => setSubtab('tugas')}
            className={`px-gutter-md py-1.5 rounded-full font-label text-label-md transition-colors duration-state-change ${
              subtab === 'tugas'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Daftar Tugas
          </button>
        </div>
      </header>

      {/* Subtab 1: Riwayat Jurnal */}
      {subtab === 'jurnal' && (
        <section className="flex flex-col gap-gutter-md">
          {/* Filter Bar */}
          <JournalFilterBar
            search={search}
            onSearchChange={handleSearchChange}
            activeTag={activeTag}
            onTagChange={handleTagChange}
            tags={tags}
            from={from}
            onFromChange={handleFromChange}
            to={to}
            onToChange={handleToChange}
            onResetFilters={handleResetFilters}
            onManageTags={() => setTagModalOpen(true)}
          />

          {/* Journal Entries List */}
          {loading ? (
            <div className="rounded-xl bg-light-surface-container border border-light-outline-variant p-gutter-lg flex items-center justify-center min-h-48">
              <p className="font-label text-label-md text-light-on-surface-variant animate-pulse">
                Memuat riwayat jurnal...
              </p>
            </div>
          ) : error ? (
            <div className="rounded-xl bg-light-error-container text-light-on-error-container p-gutter-lg flex items-center justify-between">
              <p className="font-body text-body-sm">{error}</p>
              <button
                onClick={loadData}
                className="px-3 py-1 bg-light-surface-container-lowest rounded-full text-light-on-surface font-label text-label-sm"
              >
                Coba Lagi
              </button>
            </div>
          ) : journals.length === 0 ? (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-xl text-center flex flex-col items-center justify-center gap-2">
              <span className="material-symbols-outlined text-headline-lg text-light-on-surface-variant">
                auto_stories
              </span>
              <p className="font-headline text-title-md text-light-on-surface">
                Belum ada jurnal tercatat
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {search || activeTag !== 'all' || from || to
                  ? 'Tidak ada jurnal yang sesuai dengan filter pencarian.'
                  : 'Mulai catat kegiatan harianmu dengan menekan tombol Tambah Jurnal.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigateToCreate(null)}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
              >
                <span className="material-symbols-outlined text-body-md">add</span>
                <span>Catat Jurnal Sekarang</span>
              </button>
            </div>
          ) : (
            <>
              <div ref={staggerRef} className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
                {journals.map((journal) => (
                  <JournalCard
                    key={journal.id}
                    journal={journal}
                    onEdit={onEditJournal}
                    onDelete={handleDeleteJournal}
                    onOpenDetail={setDetailJournal}
                  />
                ))}
              </div>

              <Pagination
                meta={paginationMeta}
                onPageChange={setPage}
                onPerPageChange={handlePerPageChange}
              />
            </>
          )}
        </section>
      )}

      {/* Subtab 2: Daftar Tugas */}
      {subtab === 'tugas' && (
        <section>
          <TaskListView
            onRecordProgress={(task) => onNavigateToCreate(task.id)}
            showToast={showToast}
          />
        </section>
      )}
      <TagManagerModal 
        isOpen={isTagModalOpen} 
        onClose={() => setTagModalOpen(false)} 
        onTagsChanged={loadData}
      />
      <JournalDetailModal
        isOpen={Boolean(detailJournal)}
        journal={detailJournal}
        onClose={() => setDetailJournal(null)}
        onEdit={onEditJournal}
      />
    </div>
  );
}
