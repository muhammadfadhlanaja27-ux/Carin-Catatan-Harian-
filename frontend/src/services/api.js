const API_BASE = '/api/v1';

export async function fetchDashboard(period = 'daily', date = null) {
  const params = new URLSearchParams();
  if (period) params.append('period', period);
  if (date) params.append('date', date);

  const res = await fetch(`${API_BASE}/dashboard?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Gagal memuat data dashboard: ${res.statusText}`);
  }
  const json = await res.json();
  return json.data;
}

export function getExportUrl(period = 'weekly', date = null) {
  const params = new URLSearchParams({ period });
  if (date) params.append('date', date);
  return `${API_BASE}/recaps/export?${params.toString()}`;
}

export async function fetchTasks({ status = '', urgency = '', search = '', month = '', page = 1, per_page = 10, all = false } = {}) {
  const params = new URLSearchParams();
  if (status && status !== 'all') params.append('status', status);
  if (urgency && urgency !== 'all') params.append('urgency', urgency);
  if (search) params.append('search', search);
  if (month) params.append('month', month);
  if (all) {
    params.append('all', 'true');
  } else {
    if (page) params.append('page', page);
    if (per_page) params.append('per_page', per_page);
  }

  const res = await fetch(`${API_BASE}/tasks?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Gagal memuat daftar tugas');
  }
  const json = await res.json();
  return { data: json.data, meta: json.meta };
}

export async function fetchTask(id) {
  const res = await fetch(`${API_BASE}/tasks/${id}`);
  if (!res.ok) {
    throw new Error('Gagal memuat detail tugas');
  }
  const json = await res.json();
  return json.data;
}

export async function createTask(taskData) {
  const res = await fetch(`${API_BASE}/tasks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(taskData),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Gagal membuat tugas');
  }
  const json = await res.json();
  return json.data;
}

export async function updateTask(id, taskData) {
  const res = await fetch(`${API_BASE}/tasks/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(taskData),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Gagal memperbarui tugas');
  }
  const json = await res.json();
  return json.data;
}

export async function deleteTask(id) {
  const res = await fetch(`${API_BASE}/tasks/${id}`, {
    method: 'DELETE',
  });

  if (!res.ok) {
    throw new Error('Gagal menghapus tugas');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchActiveTasks() {
  const res = await fetch(`${API_BASE}/tasks?all=true`);
  if (!res.ok) {
    throw new Error('Gagal memuat daftar tugas');
  }
  const json = await res.json();
  return json.data.filter((t) => t.status !== 'done');
}

export async function updateTaskStatus(taskId, status) {
  return updateTask(taskId, { status });
}

// Jurnal Harian Endpoints
export async function fetchJournals({ search = '', tag = '', from = '', to = '', page = 1, per_page = 10 } = {}) {
  const params = new URLSearchParams();
  if (search) params.append('search', search);
  if (tag && tag !== 'all') params.append('tag', tag);
  if (from) params.append('from', from);
  if (to) params.append('to', to);
  if (page) params.append('page', page);
  if (per_page) params.append('per_page', per_page);

  const res = await fetch(`${API_BASE}/journals?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Gagal memuat riwayat jurnal');
  }
  const json = await res.json();
  return { data: json.data, meta: json.meta };
}

export async function fetchJournal(id) {
  const res = await fetch(`${API_BASE}/journals/${id}`);
  if (!res.ok) {
    throw new Error('Gagal memuat detail jurnal');
  }
  const json = await res.json();
  return json.data;
}

export async function createJournal(formData) {
  const res = await fetch(`${API_BASE}/journals`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Gagal menyimpan jurnal harian');
  }
  const json = await res.json();
  return json.data;
}

export async function updateJournal(id, formData) {
  // Method spoofing for multipart/form-data
  if (!formData.has('_method')) {
    formData.append('_method', 'PUT');
  }

  const res = await fetch(`${API_BASE}/journals/${id}`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Gagal memperbarui jurnal harian');
  }
  const json = await res.json();
  return json.data;
}

export async function deleteJournal(id) {
  const res = await fetch(`${API_BASE}/journals/${id}`, {
    method: 'DELETE',
  });

  if (!res.ok) {
    throw new Error('Gagal menghapus jurnal');
  }
  const json = await res.json();
  return json.data;
}

export async function deleteJournalAttachment(attachmentId) {
  const res = await fetch(`${API_BASE}/journal-attachments/${attachmentId}`, {
    method: 'DELETE',
  });

  if (!res.ok) {
    throw new Error('Gagal menghapus lampiran');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchTags({ page = 1, per_page = 10, all = false } = {}) {
  const params = new URLSearchParams();
  if (all) {
    params.append('all', 'true');
  } else {
    if (page) params.append('page', page);
    if (per_page) params.append('per_page', per_page);
  }

  const res = await fetch(`${API_BASE}/tags?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Gagal memuat daftar tag');
  }
  const json = await res.json();
  return { data: json.data, meta: json.meta };
}

export async function createTag(name) {
  const res = await fetch(`${API_BASE}/tags`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify({ name }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Gagal membuat tag');
  }
  const json = await res.json();
  return json.data;
}

export async function updateTag(id, name) {
  const res = await fetch(`${API_BASE}/tags/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify({ name }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Gagal memperbarui tag');
  }
  const json = await res.json();
  return json.data;
}

export async function deleteTag(id) {
  const res = await fetch(`${API_BASE}/tags/${id}`, {
    method: 'DELETE',
  });

  if (!res.ok) {
    throw new Error('Gagal menghapus tag');
  }
  const json = await res.json();
  return json.data;
}

// Kalender Interaktif
export async function fetchCalendarData(month = null) {
  const params = new URLSearchParams();
  if (month) params.append('month', month);

  const res = await fetch(`${API_BASE}/calendar?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Gagal memuat data kalender');
  }
  const json = await res.json();
  return json.data;
}

// Google Calendar Integration
export async function fetchGoogleCalendarStatus() {
  const res = await fetch(`${API_BASE}/google/status`);
  if (!res.ok) {
    throw new Error('Gagal memuat status Google Calendar');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchGoogleAuthUrl() {
  const res = await fetch(`${API_BASE}/google/auth`);
  if (!res.ok) {
    throw new Error('Gagal memuat URL otorisasi Google');
  }
  const json = await res.json();
  return json.data;
}

export async function disconnectGoogleCalendar() {
  const res = await fetch(`${API_BASE}/google/disconnect`, {
    method: 'POST',
  });
  if (!res.ok) {
    throw new Error('Gagal memutus koneksi Google Calendar');
  }
  const json = await res.json();
  return json.data;
}

export async function syncAllToGoogleCalendar() {
  const res = await fetch(`${API_BASE}/google/sync-all`, {
    method: 'POST',
  });
  if (!res.ok) {
    throw new Error('Gagal sinkronisasi ke Google Calendar');
  }
  const json = await res.json();
  return json.data;
}