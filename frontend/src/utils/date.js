export function getTodayWibDateString() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function getTodayWibMonthString() {
  return getTodayWibDateString().substring(0, 7);
}

/**
 * Mengembalikan rentang tanggal awal dan akhir (YYYY-MM-DD) untuk bulan YYYY-MM.
 */
export function getMonthDateRange(monthStr) {
  const [year, month] = monthStr.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  const paddedMonth = String(month).padStart(2, '0');
  return {
    from: `${year}-${paddedMonth}-01`,
    to: `${year}-${paddedMonth}-${String(lastDay).padStart(2, '0')}`,
  };
}

/**
 * Format string tanggal YYYY-MM-DD ke format Indonesia tanpa pergeseran timezone UTC
 */
export function formatShortDateIndo(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(date);
}

export function formatFullDateIndo(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDayHeaderIndo(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatTimeWib(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  const hhmm = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${hhmm.replace(':', '.')} WIB`;
}

export function formatActivityDateGroup(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  const dateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(date);
  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  const dayMs = 86400000;
  const diff = Math.round((Date.parse(todayStr) - Date.parse(dateStr)) / dayMs);
  if (diff === 0) return 'Hari ini';
  if (diff === 1) return 'Kemarin';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatMonthYearIndo(monthStr) {
  if (!monthStr) return '';
  const [year, month] = monthStr.split('-');
  const date = new Date(Number(year), Number(month) - 1, 1);
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function getPreviousMonth(monthStr) {
  const [year, month] = monthStr.split('-').map(Number);
  const date = new Date(year, month - 2, 1);
  const prevY = date.getFullYear();
  const prevM = String(date.getMonth() + 1).padStart(2, '0');
  return `${prevY}-${prevM}`;
}

export function getNextMonth(monthStr) {
  const [year, month] = monthStr.split('-').map(Number);
  const date = new Date(year, month, 1);
  const nextY = date.getFullYear();
  const nextM = String(date.getMonth() + 1).padStart(2, '0');
  return `${nextY}-${nextM}`;
}

export function generateCalendarCells(monthStr) {
  const [year, month] = monthStr.split('-').map(Number);

  // First day of target month
  const firstDate = new Date(year, month - 1, 1);
  // Last day of target month
  const lastDate = new Date(year, month, 0);
  const daysInMonth = lastDate.getDate();

  // Day of week: 1 (Mon) - 7 (Sun)
  const firstDayOfWeek = firstDate.getDay() === 0 ? 7 : firstDate.getDay();
  const leadingDaysCount = firstDayOfWeek - 1;

  // Last day of previous month
  const prevMonthLastDate = new Date(year, month - 1, 0);
  const daysInPrevMonth = prevMonthLastDate.getDate();

  const cells = [];

  // 1. Leading days from previous month
  for (let i = leadingDaysCount - 1; i >= 0; i--) {
    const dayNum = daysInPrevMonth - i;
    const prevMonthDate = new Date(year, month - 2, dayNum);
    const y = prevMonthDate.getFullYear();
    const m = String(prevMonthDate.getMonth() + 1).padStart(2, '0');
    const d = String(dayNum).padStart(2, '0');
    cells.push({
      dateStr: `${y}-${m}-${d}`,
      dayNumber: dayNum,
      isCurrentMonth: false,
      isWeekend: prevMonthDate.getDay() === 0 || prevMonthDate.getDay() === 6,
    });
  }

  // 2. Days in current month
  for (let day = 1; day <= daysInMonth; day++) {
    const d = String(day).padStart(2, '0');
    const m = String(month).padStart(2, '0');
    const curDate = new Date(year, month - 1, day);
    cells.push({
      dateStr: `${year}-${m}-${d}`,
      dayNumber: day,
      isCurrentMonth: true,
      isWeekend: curDate.getDay() === 0 || curDate.getDay() === 6,
    });
  }

  // 3. Trailing days from next month to fill grid
  const remaining = 7 - (cells.length % 7);
  if (remaining < 7) {
    for (let day = 1; day <= remaining; day++) {
      const nextMonthDate = new Date(year, month, day);
      const y = nextMonthDate.getFullYear();
      const m = String(nextMonthDate.getMonth() + 1).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      cells.push({
        dateStr: `${y}-${m}-${d}`,
        dayNumber: day,
        isCurrentMonth: false,
        isWeekend: nextMonthDate.getDay() === 0 || nextMonthDate.getDay() === 6,
      });
    }
  }

  return cells;
}
