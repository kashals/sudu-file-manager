import { afterEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import {
  apiClient,
  batchArchiveNotes,
  batchDeleteNotes,
  batchMoveNotes,
  cleanQueryParams,
  createFolder,
  createNote,
  deleteFolder,
  deleteNote,
  fetchFolders,
  fetchNotes,
  formatApiError,
  getDeviceId,
  moveNoteToFolder,
  setNoteArchived,
  setNotePinned,
  updateFolder,
  updateNote,
} from './api.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
  };
}

describe('getDeviceId', () => {
  it('generates and persists a valid workspace identifier', () => {
    const storage = createMemoryStorage();
    const first = getDeviceId(storage);
    const second = getDeviceId(storage);

    expect(first).toMatch(/^[a-zA-Z0-9_-]{8,64}$/);
    expect(second).toBe(first);
  });

  it('replaces tampered invalid stored identifiers', () => {
    const storage = createMemoryStorage({ sudu_device_id: 'bad!' });
    const resolved = getDeviceId(storage);

    expect(resolved).toMatch(/^[a-zA-Z0-9_-]{8,64}$/);
    expect(resolved).not.toBe('bad!');
  });
});

describe('formatApiError', () => {
  it('normalizes structured backend validation errors', () => {
    const err = new AxiosError(
      'Request failed with status code 400',
      'ERR_BAD_REQUEST',
      { headers: new AxiosHeaders() },
      null,
      {
        status: 400,
        statusText: 'Bad Request',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          error: 'Validation failed',
          code: 'VALIDATION_ERROR',
          details: ['name: must not be blank'],
        },
      }
    );

    const formatted = formatApiError(err);
    expect(formatted).toEqual({
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      status: 400,
      details: ['name: must not be blank'],
      retryAfter: null,
    });
  });

  it('parses retry-after metadata on 429 rate limits', () => {
    const err = new AxiosError(
      'Too Many Requests',
      'ERR_BAD_REQUEST',
      { headers: new AxiosHeaders() },
      null,
      {
        status: 429,
        statusText: 'Too Many Requests',
        headers: { 'retry-after': '42' },
        config: { headers: new AxiosHeaders() },
        data: {
          error: 'Rate limit exceeded.',
          code: 'RATE_LIMIT_EXCEEDED',
        },
      }
    );

    const formatted = formatApiError(err);
    expect(formatted.status).toBe(429);
    expect(formatted.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(formatted.retryAfter).toBe(42);
    expect(formatted.message).toContain('Retry in 42s.');
  });

  it('handles timeouts and network outages cleanly', () => {
    const timeoutErr = new AxiosError('timeout', 'ECONNABORTED');
    expect(formatApiError(timeoutErr)).toEqual({
      message: 'Request timed out. Server did not respond.',
      code: 'TIMEOUT',
      status: null,
      details: [],
      retryAfter: null,
    });

    const offlineErr = new AxiosError('Network Error', 'ERR_NETWORK');
    expect(formatApiError(offlineErr)).toEqual({
      message: 'Unable to connect to backend service.',
      code: 'NETWORK_ERROR',
      status: null,
      details: [],
      retryAfter: null,
    });
  });
});

describe('folder API client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('requests folder CRUD endpoints with URL encoding and returns payloads', async () => {
    const sampleFolder = { id: 'fld/1', name: 'Specs', color: '#10b981', noteCount: 0 };
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [sampleFolder] });
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: sampleFolder });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({ data: { ...sampleFolder, name: 'API' } });
    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ status: 204 });

    expect(await fetchFolders()).toEqual([sampleFolder]);
    expect(getSpy).toHaveBeenCalledWith('/folders');

    expect(await createFolder({ name: 'Specs', color: '#10b981' })).toEqual(sampleFolder);
    expect(postSpy).toHaveBeenCalledWith('/folders', { name: 'Specs', color: '#10b981' });

    expect(await updateFolder('fld/1', { name: 'API' })).toEqual({ ...sampleFolder, name: 'API' });
    expect(putSpy).toHaveBeenCalledWith('/folders/fld%2F1', { name: 'API' });

    expect(await deleteFolder('fld/1')).toBeUndefined();
    expect(deleteSpy).toHaveBeenCalledWith('/folders/fld%2F1', undefined);

    expect(await deleteFolder('fld/1', 'delete')).toBeUndefined();
    expect(deleteSpy).toHaveBeenCalledWith('/folders/fld%2F1', {
      params: { noteAction: 'delete' },
    });
  });

  it('normalizes backend conflict errors from folder mutations', async () => {
    const conflictError = new AxiosError(
      'Conflict',
      'ERR_BAD_REQUEST',
      { headers: new AxiosHeaders() },
      null,
      {
        status: 409,
        statusText: 'Conflict',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { error: 'Folder name already exists', code: 'CONFLICT' },
      }
    );
    vi.spyOn(apiClient, 'post').mockRejectedValue(conflictError);

    await expect(createFolder({ name: 'Specs', color: '#10b981' })).rejects.toEqual({
      message: 'Folder name already exists',
      code: 'CONFLICT',
      status: 409,
      details: [],
      retryAfter: null,
    });
  });
});

describe('note API client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('prunes blank and null query parameters while preserving booleans', () => {
    expect(
      cleanQueryParams({
        archived: false,
        folderId: null,
        category: undefined,
        q: '  roadmap  ',
        empty: '   ',
        sort: 'updated_desc',
      })
    ).toEqual({
      archived: false,
      q: 'roadmap',
      sort: 'updated_desc',
    });
  });

  it('dispatches note list, CRUD, single actions, and batch endpoints with encoded IDs', async () => {
    const sampleNote = { id: 'n/1', title: 'Spec', pinned: false, archived: false };
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [sampleNote] });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({ data: sampleNote });
    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: sampleNote });
    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ status: 204 });
    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValueOnce({ data: sampleNote })
      .mockResolvedValue({ data: { affectedCount: 2 } });

    expect(await fetchNotes({ archived: false, q: ' ', sort: 'updated_desc' })).toEqual([
      sampleNote,
    ]);
    expect(getSpy).toHaveBeenCalledWith('/notes', {
      params: { archived: false, sort: 'updated_desc' },
    });

    expect(await createNote({ title: 'Spec', content: 'Body' })).toEqual(sampleNote);
    expect(postSpy).toHaveBeenNthCalledWith(1, '/notes', { title: 'Spec', content: 'Body' });

    expect(await updateNote('n/1', { title: 'Spec 2', content: 'Updated' })).toEqual(sampleNote);
    expect(putSpy).toHaveBeenCalledWith('/notes/n%2F1', { title: 'Spec 2', content: 'Updated' });

    await setNotePinned('n/1', true);
    expect(patchSpy).toHaveBeenNthCalledWith(1, '/notes/n%2F1/pin', { pinned: true });

    await setNoteArchived('n/1', true);
    expect(patchSpy).toHaveBeenNthCalledWith(2, '/notes/n%2F1/archive', { archived: true });

    await moveNoteToFolder('n/1', '');
    expect(patchSpy).toHaveBeenNthCalledWith(3, '/notes/n%2F1/folder', { folderId: null });

    expect(await deleteNote('n/1')).toBeUndefined();
    expect(deleteSpy).toHaveBeenCalledWith('/notes/n%2F1');

    expect(await batchArchiveNotes(['n1', 'n2'], true)).toEqual({ affectedCount: 2 });
    expect(postSpy).toHaveBeenNthCalledWith(2, '/notes/batch/archive', {
      noteIds: ['n1', 'n2'],
      archived: true,
    });

    await batchMoveNotes(['n1'], '');
    expect(postSpy).toHaveBeenNthCalledWith(3, '/notes/batch/move', {
      noteIds: ['n1'],
      folderId: null,
    });

    await batchDeleteNotes(['n1', 'n2']);
    expect(postSpy).toHaveBeenNthCalledWith(4, '/notes/batch/delete', {
      noteIds: ['n1', 'n2'],
    });
  });
});
