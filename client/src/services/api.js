import axios from 'axios';

const DEVICE_ID_KEY = 'sudu_device_id';
const DEVICE_ID_PATTERN = /^[a-zA-Z0-9_-]{8,64}$/;

const rawBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  (typeof window !== 'undefined' ? '/api' : 'http://localhost:8080/api');
const API_BASE_URL = rawBaseUrl.trim().replace(/\/+$/, '') || '/api';

function generateDeviceId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const randomPart = Math.random().toString(36).slice(2, 12);
  const timePart = Date.now().toString(36);
  return `ws_${timePart}_${randomPart}`;
}

export function getDeviceId(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!storage) {
    return 'default-workspace';
  }
  try {
    const existing = storage.getItem(DEVICE_ID_KEY);
    if (existing && DEVICE_ID_PATTERN.test(existing)) {
      return existing;
    }
    const created = generateDeviceId();
    storage.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    return generateDeviceId();
  }
}

export function formatApiError(error) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? null;
    const data = error.response?.data;
    const rawRetryAfter = error.response?.headers?.['retry-after'];
    const parsedRetry = rawRetryAfter ? Number.parseInt(String(rawRetryAfter), 10) : NaN;
    const retryAfter = Number.isFinite(parsedRetry) && parsedRetry > 0 ? parsedRetry : null;
    const details = Array.isArray(data?.details) ? data.details : [];
    const code = typeof data?.code === 'string' ? data.code : null;

    if (status === 429) {
      const waitNote = retryAfter ? ` Retry in ${retryAfter}s.` : '';
      return {
        message: (data?.error || 'Rate limit exceeded.') + waitNote,
        code: code || 'RATE_LIMIT_EXCEEDED',
        status,
        details,
        retryAfter,
      };
    }

    if (data && typeof data.error === 'string' && data.error.trim()) {
      return {
        message: data.error,
        code,
        status,
        details,
        retryAfter,
      };
    }

    if (error.code === 'ECONNABORTED') {
      return {
        message: 'Request timed out. Server did not respond.',
        code: 'TIMEOUT',
        status,
        details: [],
        retryAfter: null,
      };
    }

    if (!error.response) {
      return {
        message: 'Unable to connect to backend service.',
        code: 'NETWORK_ERROR',
        status: null,
        details: [],
        retryAfter: null,
      };
    }

    return {
      message: error.message || 'Unexpected request failure.',
      code,
      status,
      details,
      retryAfter,
    };
  }

  if (error instanceof Error) {
    return {
      message: error.message,
      code: null,
      status: null,
      details: [],
      retryAfter: null,
    };
  }

  return {
    message: 'An unknown error occurred.',
    code: null,
    status: null,
    details: [],
    retryAfter: null,
  };
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  config.headers = config.headers || {};
  config.headers['X-Device-ID'] = getDeviceId();
  return config;
});

async function performRequest(requestPromise) {
  try {
    const response = await requestPromise;
    return response.data;
  } catch (error) {
    throw formatApiError(error);
  }
}

export function checkHealth() {
  return performRequest(apiClient.get('/health'));
}

export function fetchFolders() {
  return performRequest(apiClient.get('/folders'));
}

export function createFolder(payload) {
  return performRequest(apiClient.post('/folders', payload));
}

export function updateFolder(folderId, payload) {
  return performRequest(apiClient.put(`/folders/${encodeURIComponent(folderId)}`, payload));
}

export async function deleteFolder(folderId, noteAction = 'unassign') {
  const options =
    noteAction && noteAction !== 'unassign' ? { params: { noteAction } } : undefined;
  await performRequest(apiClient.delete(`/folders/${encodeURIComponent(folderId)}`, options));
}

export function cleanQueryParams(params = {}) {
  const cleaned = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined) {
      continue;
    }
    if (typeof value === 'string' && !value.trim()) {
      continue;
    }
    cleaned[key] = typeof value === 'string' ? value.trim() : value;
  }
  return cleaned;
}

export function fetchNotes(params = {}) {
  return performRequest(apiClient.get('/notes', { params: cleanQueryParams(params) }));
}

export function createNote(payload) {
  return performRequest(apiClient.post('/notes', payload));
}

export function updateNote(noteId, payload) {
  return performRequest(apiClient.put(`/notes/${encodeURIComponent(noteId)}`, payload));
}

export function setNotePinned(noteId, pinned) {
  return performRequest(apiClient.patch(`/notes/${encodeURIComponent(noteId)}/pin`, { pinned }));
}

export function setNoteArchived(noteId, archived) {
  return performRequest(
    apiClient.patch(`/notes/${encodeURIComponent(noteId)}/archive`, { archived })
  );
}

export function moveNoteToFolder(noteId, folderId) {
  return performRequest(
    apiClient.patch(`/notes/${encodeURIComponent(noteId)}/folder`, { folderId: folderId || null })
  );
}

export async function deleteNote(noteId) {
  await performRequest(apiClient.delete(`/notes/${encodeURIComponent(noteId)}`));
}

export function batchArchiveNotes(noteIds, archived) {
  return performRequest(apiClient.post('/notes/batch/archive', { noteIds, archived }));
}

export function batchMoveNotes(noteIds, folderId) {
  return performRequest(
    apiClient.post('/notes/batch/move', { noteIds, folderId: folderId || null })
  );
}

export function batchDeleteNotes(noteIds) {
  return performRequest(apiClient.post('/notes/batch/delete', { noteIds }));
}
