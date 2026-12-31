const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');
const API_BASE = RAW_API_BASE;
const API_ORIGIN = /^https?:\/\//.test(API_BASE) ? new URL(API_BASE).origin : '';

let csrfReady = false;
let csrfRequest = null;

function getCookie(name) {
  const prefix = `${name}=`;
  const cookie = document.cookie.split('; ').find((item) => item.startsWith(prefix));
  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : null;
}

async function ensureCsrfCookie() {
  if (csrfReady) return;
  if (!csrfRequest) {
    csrfRequest = fetch(`${API_ORIGIN}/sanctum/csrf-cookie`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    }).then((res) => {
      if (!res.ok) throw new Error('Gagal menyiapkan sesi keamanan.');
      csrfReady = true;
    }).finally(() => {
      csrfRequest = null;
    });
  }
  await csrfRequest;
}

function buildHeaders(options, isSafeMethod) {
  const headers = new Headers(options.headers || {});
  headers.set('Accept', 'application/json');

  if (!isSafeMethod) {
    const token = getCookie('XSRF-TOKEN');
    if (token) headers.set('X-XSRF-TOKEN', token);
  }

  return headers;
}

function sendRequest(path, options, headers) {
  return fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });
}

export async function apiFetch(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const isSafeMethod = ['GET', 'HEAD', 'OPTIONS'].includes(method);

  if (!isSafeMethod) {
    await ensureCsrfCookie();
  }

  let res = await sendRequest(path, options, buildHeaders(options, isSafeMethod));

  if (res.status === 419 && !isSafeMethod) {
    csrfReady = false;
    await ensureCsrfCookie();
    res = await sendRequest(path, options, buildHeaders(options, isSafeMethod));
  }

  if (res.status === 401 && !path.startsWith('/auth/me')) {
    window.dispatchEvent(new CustomEvent('carin:unauthorized'));
  }

  return res;
}

async function readError(res, fallback) {
  const err = await res.json().catch(() => ({}));
  return new Error(err.message || fallback);
}

export async function fetchAuthMe() {
  const res = await apiFetch('/auth/me');
  if (!res.ok) throw new Error('Sesi tidak ditemukan');
  const json = await res.json();
  return json.data;
}

export async function fetchGoogleLoginUrl() {
  const res = await apiFetch('/auth/google/redirect');
  if (!res.ok) throw await readError(res, 'Gagal memuat URL login Google');
  const json = await res.json();
  const authUrl = json.data.auth_url;

  try {
    const url = new URL(authUrl);
    if (url.protocol !== 'https:' || url.hostname !== 'accounts.google.com') {
      throw new Error('invalid');
    }
  } catch {
    throw new Error('URL login Google tidak valid. Coba lagi nanti.');
  }

  return authUrl;
}

export async function loginPassword({ email, password }) {
  const res = await apiFetch('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw await readError(res, 'Gagal masuk.');
  const json = await res.json();
  return json.data.user;
}

export async function setPassword({ currentPassword, password, passwordConfirmation }) {
  const body = { password, password_confirmation: passwordConfirmation };
  if (currentPassword) body.current_password = currentPassword;
  const res = await apiFetch('/auth/password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw await readError(res, 'Gagal menyimpan password.');
  const json = await res.json();
  return json.data;
}

export async function register({ name, email, password, passwordConfirmation }) {
  const res = await apiFetch('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password, password_confirmation: passwordConfirmation }),
  });
  if (!res.ok) throw await readError(res, 'Gagal mendaftar.');
  const json = await res.json();
  return json.data.user;
}

export async function logout() {
  const res = await apiFetch('/auth/logout', { method: 'POST' });
  if (!res.ok) throw await readError(res, 'Gagal keluar');
  return true;
}

export async function deleteAccount(email) {
  const res = await apiFetch('/auth/account', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) throw await readError(res, 'Gagal menghapus akun');
  return true;
}

export async function fetchDashboard(period = 'daily', date = null) {
  const params = new URLSearchParams();
  if (period) params.append('period', period);
  if (date) params.append('date', date);

  const res = await apiFetch(`/dashboard?${params.toString()}`);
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

  const res = await apiFetch(`/tasks?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Gagal memuat daftar tugas');
  }
  const json = await res.json();
  return { data: json.data, meta: json.meta };
}

export async function fetchTask(id) {
  const res = await apiFetch(`/tasks/${id}`);
  if (!res.ok) {
    throw new Error('Gagal memuat detail tugas');
  }
  const json = await res.json();
  return json.data;
}

export async function createTask(taskData) {
  const res = await apiFetch('/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(taskData),
  });

  if (!res.ok) throw await readError(res, 'Gagal membuat tugas');
  const json = await res.json();
  return json.data;
}

export async function updateTask(id, taskData) {
  const res = await apiFetch(`/tasks/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(taskData),
  });

  if (!res.ok) throw await readError(res, 'Gagal memperbarui tugas');
  const json = await res.json();
  return json.data;
}

export async function deleteTask(id) {
  const res = await apiFetch(`/tasks/${id}`, { method: 'DELETE' });

  if (!res.ok) throw new Error('Gagal menghapus tugas');
  const json = await res.json();
  return json.data;
}

export async function fetchActiveTasks() {
  const res = await apiFetch('/tasks?all=true');
  if (!res.ok) {
    throw new Error('Gagal memuat daftar tugas');
  }
  const json = await res.json();
  return json.data.filter((t) => t.status !== 'done');
}

export async function updateTaskStatus(taskId, status) {
  return updateTask(taskId, { status });
}

export async function fetchSubtasks(taskId) {
  const res = await apiFetch(`/tasks/${taskId}/subtasks`);
  if (!res.ok) throw new Error('Gagal memuat checklist');
  return (await res.json()).data;
}

export async function createSubtask(taskId, payload) {
  const res = await apiFetch(`/tasks/${taskId}/subtasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await readError(res, 'Gagal menambah subtask');
  return (await res.json()).data;
}

export async function updateSubtask(taskId, subtaskId, payload) {
  const res = await apiFetch(`/tasks/${taskId}/subtasks/${subtaskId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await readError(res, 'Gagal memperbarui subtask');
  return (await res.json()).data;
}

export async function toggleSubtask(taskId, subtaskId) {
  const res = await apiFetch(`/tasks/${taskId}/subtasks/${subtaskId}/toggle`, { method: 'POST' });
  if (!res.ok) throw await readError(res, 'Gagal mengubah status subtask');
  return (await res.json()).data;
}

export async function deleteSubtask(taskId, subtaskId) {
  const res = await apiFetch(`/tasks/${taskId}/subtasks/${subtaskId}`, { method: 'DELETE' });
  if (!res.ok) throw await readError(res, 'Gagal menghapus subtask');
  return (await res.json()).data;
}

export async function fetchTaskActivities(taskId, limit = '5') {
  const res = await apiFetch(`/tasks/${taskId}/activities?limit=${limit}`);
  if (!res.ok) throw new Error('Gagal memuat aktivitas tugas');
  const json = await res.json();
  return { activities: json.data, total: json.meta?.total ?? json.data.length };
}

export async function createTaskActivity(taskId, description) {
  const res = await apiFetch(`/tasks/${taskId}/activities`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ description }),
  });
  if (!res.ok) throw await readError(res, 'Gagal menambah catatan progres');
  return (await res.json()).data;
}

export async function deleteTaskActivity(taskId, activityId) {
  const res = await apiFetch(`/tasks/${taskId}/activities/${activityId}`, { method: 'DELETE' });
  if (!res.ok) throw await readError(res, 'Gagal menghapus catatan progres');
  return (await res.json()).data;
}

export async function fetchJournals({ search = '', tag = '', from = '', to = '', page = 1, per_page = 10 } = {}) {
  const params = new URLSearchParams();
  if (search) params.append('search', search);
  if (tag && tag !== 'all') params.append('tag', tag);
  if (from) params.append('from', from);
  if (to) params.append('to', to);
  if (page) params.append('page', page);
  if (per_page) params.append('per_page', per_page);

  const res = await apiFetch(`/journals?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Gagal memuat riwayat jurnal');
  }
  const json = await res.json();
  return { data: json.data, meta: json.meta };
}

export async function fetchJournal(id) {
  const res = await apiFetch(`/journals/${id}`);
  if (!res.ok) {
    throw new Error('Gagal memuat detail jurnal');
  }
  const json = await res.json();
  return json.data;
}

export async function createJournal(formData) {
  const res = await apiFetch('/journals', {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) throw await readError(res, 'Gagal menyimpan jurnal harian');
  const json = await res.json();
  return json.data;
}

export async function updateJournal(id, formData) {
  if (!formData.has('_method')) {
    formData.append('_method', 'PUT');
  }

  const res = await apiFetch(`/journals/${id}`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) throw await readError(res, 'Gagal memperbarui jurnal harian');
  const json = await res.json();
  return json.data;
}

export async function deleteJournal(id) {
  const res = await apiFetch(`/journals/${id}`, { method: 'DELETE' });

  if (!res.ok) throw new Error('Gagal menghapus jurnal');
  const json = await res.json();
  return json.data;
}

export async function deleteJournalAttachment(attachmentId) {
  const res = await apiFetch(`/journal-attachments/${attachmentId}`, { method: 'DELETE' });

  if (!res.ok) throw new Error('Gagal menghapus lampiran');
  const json = await res.json();
  return json.data;
}

export function getTaskAttachmentFileUrl(attachmentId) {
  return `${API_BASE}/task-attachments/${attachmentId}/file`;
}

export function getJournalAttachmentFileUrl(attachmentId) {
  return `${API_BASE}/journal-attachments/${attachmentId}/file`;
}

async function downloadAttachmentFile(url, fileName) {
  const res = await apiFetch(url);

  if (!res.ok) throw new Error('Gagal mengunduh foto');

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}

export function downloadTaskAttachment(attachmentId, fileName) {
  return downloadAttachmentFile(`/task-attachments/${attachmentId}/file?download=1`, fileName);
}

export function downloadJournalAttachment(attachmentId, fileName) {
  return downloadAttachmentFile(`/journal-attachments/${attachmentId}/file?download=1`, fileName);
}

export async function exportData() {
  const res = await apiFetch('/auth/export');

  if (!res.ok) throw new Error('Gagal menyiapkan ekspor data');

  const match = /filename="?([^";]+)"?/i.exec(res.headers.get('content-disposition') || '');
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = match ? match[1] : 'carin-export.zip';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}

export async function fetchTags({ page = 1, per_page = 10, all = false } = {}) {
  const params = new URLSearchParams();
  if (all) {
    params.append('all', 'true');
  } else {
    if (page) params.append('page', page);
    if (per_page) params.append('per_page', per_page);
  }

  const res = await apiFetch(`/tags?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Gagal memuat daftar tag');
  }
  const json = await res.json();
  return { data: json.data, meta: json.meta };
}

export async function createTag(name) {
  const res = await apiFetch('/tags', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });

  if (!res.ok) throw await readError(res, 'Gagal membuat tag');
  const json = await res.json();
  return json.data;
}

export async function updateTag(id, name) {
  const res = await apiFetch(`/tags/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });

  if (!res.ok) throw await readError(res, 'Gagal memperbarui tag');
  const json = await res.json();
  return json.data;
}

export async function deleteTag(id) {
  const res = await apiFetch(`/tags/${id}`, { method: 'DELETE' });

  if (!res.ok) throw new Error('Gagal menghapus tag');
  const json = await res.json();
  return json.data;
}

export async function fetchCalendarData(month = null) {
  const params = new URLSearchParams();
  if (month) params.append('month', month);

  const res = await apiFetch(`/calendar?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Gagal memuat data kalender');
  }
  const json = await res.json();
  return json.data;
}

export async function toggleRedDate(date) {
  const res = await apiFetch('/calendar/red-dates/toggle', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date }),
  });
  if (!res.ok) throw await readError(res, 'Gagal mengubah penanda tanggal merah');
  const json = await res.json();
  return json.data;
}

export async function disconnectGoogleCalendar() {
  const res = await apiFetch('/google/disconnect', { method: 'POST' });
  if (!res.ok) throw await readError(res, 'Gagal memutus koneksi Google Calendar');
  const json = await res.json();
  return json.data;
}

export async function syncAllToGoogleCalendar() {
  const res = await apiFetch('/google/sync-all', { method: 'POST' });
  if (!res.ok) throw await readError(res, 'Gagal sinkronisasi ke Google Calendar');
  const json = await res.json();
  return json.data;
}

export async function fetchPushPublicKey() {
  const res = await apiFetch('/push/public-key');
  if (!res.ok) throw await readError(res, 'Gagal memuat public key notifikasi');
  const json = await res.json();
  return json.data.publicKey;
}

export async function subscribePush(subscription) {
  const res = await apiFetch('/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(subscription),
  });
  if (!res.ok) throw await readError(res, 'Gagal mengaktifkan notifikasi');
  const json = await res.json();
  return json.data;
}

export async function unsubscribePush(endpoint) {
  const res = await apiFetch('/push/unsubscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint }),
  });
  if (!res.ok) throw await readError(res, 'Gagal menonaktifkan notifikasi');
  return true;
}

export async function testPush() {
  const res = await apiFetch('/push/test', { method: 'POST' });
  if (!res.ok) throw await readError(res, 'Gagal mengirim notifikasi uji');
  const json = await res.json();
  return json.data;
}

export async function fetchNotificationPreferences() {
  const res = await apiFetch('/notification-preferences');
  if (!res.ok) throw await readError(res, 'Gagal memuat preferensi notifikasi');
  const json = await res.json();
  return json.data;
}

export async function updateNotificationPreferences(preferences) {
  const res = await apiFetch('/notification-preferences', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(preferences),
  });
  if (!res.ok) throw await readError(res, 'Gagal memperbarui preferensi notifikasi');
  const json = await res.json();
  return json.data;
}
