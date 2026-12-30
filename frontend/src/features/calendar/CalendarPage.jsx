import React, { useState, useEffect } from 'react';
import { fetchCalendarData } from '../../services/api';
import {
  getTodayWibDateString,
  getTodayWibMonthString,
  getPreviousMonth,
  getNextMonth,
} from '../../utils/date';
import CalendarHeader from './components/CalendarHeader';
import CalendarGrid from './components/CalendarGrid';
import CalendarDetailPanel from './components/CalendarDetailPanel';
import JournalDetailModal from '../journals/JournalDetailModal';

export default function CalendarPage({ onNavigateToCreate, onEditJournal, onEditTask }) {
  const todayWib = getTodayWibDateString();
  const [currentMonth, setCurrentMonth] = useState(getTodayWibMonthString());
  const [selectedDate, setSelectedDate] = useState(todayWib);

  const [calendarData, setCalendarData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [detailJournal, setDetailJournal] = useState(null);

  const loadCalendar = async (month) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCalendarData(month);
      setCalendarData(data);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Gagal memuat kalender');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalendar(currentMonth);
  }, [currentMonth]);

  const handlePrevMonth = () => {
    const prev = getPreviousMonth(currentMonth);
    setCurrentMonth(prev);
  };

  const handleNextMonth = () => {
    const next = getNextMonth(currentMonth);
    setCurrentMonth(next);
  };

  const handleGoToToday = () => {
    const todayMonth = getTodayWibMonthString();
    setCurrentMonth(todayMonth);
    setSelectedDate(todayWib);
  };

  const handleSelectDate = (dateStr) => {
    setSelectedDate(dateStr);
    const dateMonth = dateStr.substring(0, 7);
    if (dateMonth !== currentMonth) {
      setCurrentMonth(dateMonth);
    }
  };

  const handleRedDateChanged = () => loadCalendar(currentMonth);

  const daysMap = calendarData?.days || {};
  const selectedDayData = daysMap[selectedDate] || {
    date: selectedDate,
    has_journal: false,
    journal_count: 0,
    journals: [],
    deadlines: [],
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Top Header */}
      <header className="flex items-center justify-between gap-gutter-md pb-gutter-xs">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Kalender</h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Rencanakan hari ini, dokumentasikan progres kegiatan PKL.
          </p>
        </div>
        <span className="font-note text-note-hand text-light-secondary hidden sm:inline">
          Hari yang baik :)
        </span>
      </header>

      {/* Main Responsive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Calendar Card */}
        <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <CalendarHeader
            currentMonth={currentMonth}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onGoToToday={handleGoToToday}
          />

          {loading ? (
            <div className="p-gutter-xl text-center">
              <p className="font-label text-label-md text-light-on-surface-variant animate-pulse">
                Memuat data kalender...
              </p>
            </div>
          ) : error ? (
            <div className="p-gutter-md bg-light-error-container text-light-on-error-container rounded-lg flex items-center justify-between">
              <p className="text-sm">{error}</p>
              <button
                type="button"
                onClick={() => loadCalendar(currentMonth)}
                className="px-3 py-1 bg-light-surface-container-lowest rounded-full text-xs font-label"
              >
                Coba Lagi
              </button>
            </div>
          ) : (
            <CalendarGrid
              currentMonth={currentMonth}
              selectedDate={selectedDate}
              onSelectDate={handleSelectDate}
              daysData={daysMap}
              todayDate={todayWib}
            />
          )}
        </section>

        {/* Selected Date Detail Panel */}
        <section className="lg:col-span-5 flex flex-col gap-gutter-md">
          <CalendarDetailPanel
            selectedDate={selectedDate}
            dayData={selectedDayData}
            onCreateJournal={(date) => onNavigateToCreate(null, date)}
            onOpenJournalDetail={setDetailJournal}
            onEditTask={onEditTask}
            onRedDateChanged={handleRedDateChanged}
          />
        </section>
      </div>

      <JournalDetailModal
        isOpen={Boolean(detailJournal)}
        journal={detailJournal}
        onClose={() => setDetailJournal(null)}
        onEdit={onEditJournal}
      />
    </div>
  );
}
