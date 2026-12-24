import { describe, expect, it, vi } from 'vitest';
import { createFolderStore, validateFolderInput } from './useFolders.js';

function createMockApi(overrides = {}) {
  return {
    fetchFolders: vi.fn().mockResolvedValue([]),
    createFolder: vi.fn(),
    updateFolder: vi.fn(),
    deleteFolder: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('validateFolderInput', () => {
  it('enforces required non-blank names and max length boundaries', () => {
    expect(validateFolderInput('   ')).toMatchObject({
      valid: false,
      error: 'Folder name is required',
    });

    const atLimit = 'a'.repeat(40);
    expect(validateFolderInput(` ${atLimit} `, ' #0EA5E9 ')).toEqual({
      valid: true,
      name: atLimit,
      color: '#0ea5e9',
      error: null,
    });

    const overLimit = 'a'.repeat(41);
    expect(validateFolderInput(overLimit)).toMatchObject({
      valid: false,
      error: 'Folder name must not exceed 40 characters',
    });
  });

  it('defaults blank colors and rejects invalid hex formats', () => {
    expect(validateFolderInput('Notes', null)).toEqual({
      valid: true,
      name: 'Notes',
      color: '#10b981',
      error: null,
    });

    expect(validateFolderInput('Notes', 'blue')).toMatchObject({
      valid: false,
      error: 'Color must be a 6-digit hex code',
    });
  });
});

describe('createFolderStore', () => {
  it('loads folders and recovers from failed initial load', async () => {
    const sample = { id: 'f1', name: 'Work', color: '#0ea5e9', noteCount: 2 };
    const api = createMockApi({
      fetchFolders: vi
        .fn()
        .mockRejectedValueOnce({ message: 'Service unavailable' })
        .mockResolvedValueOnce([sample]),
    });
    const store = createFolderStore(api);

    await store.loadFolders();
    expect(store.error.value).toBe('Service unavailable');
    expect(store.folders.value).toEqual([]);
    expect(store.isLoading.value).toBe(false);

    await store.loadFolders();
    expect(store.error.value).toBeNull();
    expect(store.folders.value).toEqual([sample]);
  });

  it('creates, updates, and deletes folders while preserving state on errors', async () => {
    const initial = { id: 'f1', name: 'Specs', color: '#10b981', noteCount: 1 };
    const updated = { id: 'f1', name: 'Backend Specs', color: '#f59e0b', noteCount: 1 };
    const api = createMockApi({
      fetchFolders: vi.fn().mockResolvedValue([initial]),
      createFolder: vi
        .fn()
        .mockRejectedValueOnce({ message: 'Folder name already exists', status: 409 })
        .mockResolvedValueOnce(initial),
      updateFolder: vi.fn().mockResolvedValue(updated),
    });
    const store = createFolderStore(api);

    await expect(store.addFolder({ name: 'Specs', color: '#10b981' })).rejects.toEqual({
      message: 'Folder name already exists',
      status: 409,
    });
    expect(store.folders.value).toEqual([]);
    expect(store.isMutating.value).toBe(false);

    const created = await store.addFolder({ name: ' Specs ', color: '#10B981' });
    expect(created).toEqual(initial);
    expect(store.folders.value).toEqual([initial]);

    await store.editFolder('f1', { name: 'Backend Specs', color: '#F59E0B' });
    expect(store.folders.value).toEqual([updated]);

    await store.removeFolder('f1');
    expect(store.folders.value).toEqual([]);
    expect(store.isMutating.value).toBe(false);
  });

  it('clears stale load error after a successful folder mutation', async () => {
    const created = { id: 'f2', name: 'Notes', color: '#10b981', noteCount: 0 };
    const api = createMockApi({
      fetchFolders: vi.fn().mockRejectedValue({ message: 'Unable to load folders.' }),
      createFolder: vi.fn().mockResolvedValue(created),
    });
    const store = createFolderStore(api);

    await store.loadFolders();
    expect(store.error.value).toBe('Unable to load folders.');

    await store.addFolder({ name: 'Notes', color: '#10b981' });
    expect(store.error.value).toBeNull();
    expect(store.folders.value).toEqual([created]);
  });
});
