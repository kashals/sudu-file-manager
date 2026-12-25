import { describe, expect, it, vi } from 'vitest';
import { createNoteStore, normalizeNoteTags, validateNoteInput } from './useNotes.js';

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createMockApi(overrides = {}) {
  return {
    fetchNotes: vi.fn().mockResolvedValue([]),
    createNote: vi.fn(),
    updateNote: vi.fn(),
    setNotePinned: vi.fn(),
    setNoteArchived: vi.fn(),
    moveNoteToFolder: vi.fn(),
    deleteNote: vi.fn().mockResolvedValue(undefined),
    batchArchiveNotes: vi.fn().mockResolvedValue({ affectedCount: 0 }),
    batchMoveNotes: vi.fn().mockResolvedValue({ affectedCount: 0 }),
    batchDeleteNotes: vi.fn().mockResolvedValue({ affectedCount: 0 }),
    ...overrides,
  };
}

describe('createNoteStore', () => {
  it('discards stale out-of-order loadNotes responses and manages hasLoaded cleanly', async () => {
    const slowFirst = createDeferred();
    const fastSecond = createDeferred();
    const preMutationFetch = createDeferred();
    const emptySwitchFetch = createDeferred();
    const clearSearchFetch = createDeferred();
    const noteA = { id: 'n1', title: 'Old' };
    const noteB = { id: 'n2', title: 'Fresh' };
    const api = createMockApi({
      fetchNotes: vi
        .fn()
        .mockReturnValueOnce(slowFirst.promise)
        .mockReturnValueOnce(fastSecond.promise)
        .mockReturnValueOnce(preMutationFetch.promise)
        .mockReturnValueOnce(emptySwitchFetch.promise)
        .mockReturnValueOnce(clearSearchFetch.promise),
      setNotePinned: vi.fn().mockResolvedValue({ ...noteB, pinned: true }),
    });
    const store = createNoteStore(api);
    expect(store.hasLoaded.value).toBe(false);

    const firstCall = store.loadNotes({ q: 'old' });
    const secondCall = store.loadNotes({ q: 'fresh' });

    fastSecond.resolve([noteB]);
    await secondCall;
    expect(store.notes.value).toEqual([noteB]);
    expect(store.hasLoaded.value).toBe(true);

    slowFirst.resolve([noteA]);
    await firstCall;
    expect(store.notes.value).toEqual([noteB]);

    const raceFetch = store.loadNotes({}, { clearExisting: true });
    expect(store.notes.value).toEqual([]);
    expect(store.hasLoaded.value).toBe(false);
    await store.togglePin('n2', true);
    preMutationFetch.resolve([noteA]);
    await raceFetch;
    expect(store.notes.value).toEqual([]);
    expect(store.isLoading.value).toBe(false);
    expect(store.hasLoaded.value).toBe(true);

    const emptyViewSwitch = store.loadNotes({}, { clearExisting: true });
    expect(store.hasLoaded.value).toBe(false);
    emptySwitchFetch.resolve([]);
    await emptyViewSwitch;
    expect(store.hasLoaded.value).toBe(true);

    const clearSearchReload = store.loadNotes({}, { resetEmptyState: true });
    expect(store.hasLoaded.value).toBe(false);
    clearSearchFetch.resolve([noteA]);
    await clearSearchReload;
    expect(store.hasLoaded.value).toBe(true);
    expect(store.notes.value).toEqual([noteA]);
  });

  it('updates notes on single pin, move, archive, and delete mutations', async () => {
    const initial = { id: 'n1', title: 'Spec', pinned: false, archived: false, folderId: null };
    const pinned = { ...initial, pinned: true };
    const moved = { ...pinned, folderId: 'f1' };
    const archived = { ...moved, pinned: false, archived: true };
    const api = createMockApi({
      fetchNotes: vi.fn().mockResolvedValue([initial]),
      setNotePinned: vi.fn().mockResolvedValue(pinned),
      moveNoteToFolder: vi.fn().mockResolvedValue(moved),
      setNoteArchived: vi.fn().mockResolvedValue(archived),
    });
    const store = createNoteStore(api);

    await store.loadNotes();
    await store.togglePin('n1', true);
    expect(store.notes.value[0].pinned).toBe(true);

    await store.moveNote('n1', 'f1');
    expect(store.notes.value[0].folderId).toBe('f1');

    await store.toggleArchive('n1', true);
    expect(store.notes.value).toEqual([]);

    api.fetchNotes.mockResolvedValueOnce([initial]);
    await store.loadNotes();
    await store.removeNote('n1');
    expect(store.notes.value).toEqual([]);
  });

  it('chunks batch operations, applies completed chunk updates on partial failure, and clears errors', async () => {
    const manyNotes = Array.from({ length: 125 }, (_, idx) => ({
      id: `id-${idx}`,
      title: `Note ${idx}`,
      folderId: null,
    }));
    const manyIds = manyNotes.map((note) => note.id);
    const api = createMockApi({
      fetchNotes: vi
        .fn()
        .mockRejectedValueOnce({ message: 'Backend down' })
        .mockResolvedValueOnce(manyNotes),
      batchMoveNotes: vi
        .fn()
        .mockResolvedValueOnce({ affectedCount: 100 })
        .mockResolvedValueOnce({ affectedCount: 25 }),
      batchArchiveNotes: vi
        .fn()
        .mockResolvedValueOnce({ affectedCount: 100 })
        .mockRejectedValueOnce({ message: 'Rate limited', status: 429 }),
      batchDeleteNotes: vi.fn().mockResolvedValue({ affectedCount: 1 }),
    });
    const store = createNoteStore(api);

    await store.loadNotes();
    expect(store.error.value).toBe('Backend down');

    await store.loadNotes();
    expect(store.error.value).toBeNull();

    const moveRes = await store.moveBatch(manyIds, 'f2');
    expect(api.batchMoveNotes).toHaveBeenCalledTimes(2);
    expect(api.batchMoveNotes.mock.calls[0][0]).toHaveLength(100);
    expect(api.batchMoveNotes.mock.calls[1][0]).toHaveLength(25);
    expect(moveRes).toEqual({ affectedCount: 125 });

    await expect(store.archiveBatch(manyIds, true)).rejects.toMatchObject({ status: 429 });
    expect(store.notes.value).toHaveLength(25);

    const deleteRes = await store.deleteBatch(['id-100']);
    expect(deleteRes).toEqual({ affectedCount: 1 });
    expect(store.notes.value).toHaveLength(24);
    expect(store.isMutating.value).toBe(false);
  });

  it('validates tags/inputs and executes addNote and editNote updates', async () => {
    expect(normalizeNoteTags(['  API ', 'api', '', 'Vue'])).toEqual({
      valid: true,
      tags: ['API', 'Vue'],
      error: null,
    });
    expect(normalizeNoteTags(['x'.repeat(25)])).toMatchObject({
      valid: false,
      error: 'Tag must not exceed 24 characters',
    });
    expect(normalizeNoteTags(['1', '2', '3', '4', '5', '6', '7', '8', '9'])).toMatchObject({
      valid: false,
      error: 'At most 8 tags are allowed',
    });

    expect(validateNoteInput({ title: '   ', content: '<p></p>' })).toMatchObject({
      valid: false,
      error: 'Add a title or write something in the note',
    });
    expect(validateNoteInput({ title: 'Idea', content: '<p></p>' })).toEqual({
      valid: true,
      payload: {
        title: 'Idea',
        content: '',
        category: 'Personal',
        tags: [],
        pinned: false,
        archived: false,
        folderId: null,
      },
      error: null,
    });
    expect(
      validateNoteInput({ title: '', content: `<p>${'w'.repeat(120)}</p><p>Body text</p>` })
    ).toEqual({
      valid: true,
      payload: {
        title: 'w'.repeat(60),
        content: `<p>${'w'.repeat(120)}</p><p>Body text</p>`,
        category: 'Personal',
        tags: [],
        pinned: false,
        archived: false,
        folderId: null,
      },
      error: null,
    });
    expect(
      validateNoteInput({ title: 'm'.repeat(90), content: '<p>Ignored</p>' })
    ).toMatchObject({
      valid: true,
      payload: {
        title: 'm'.repeat(90),
      },
    });
    expect(
      validateNoteInput({
        title: ' Release Notes ',
        content: 'Body',
        category: '',
        tags: ['ops', 'OPS'],
        pinned: true,
        archived: true,
        folderId: '  f1 ',
      })
    ).toEqual({
      valid: true,
      payload: {
        title: 'Release Notes',
        content: 'Body',
        category: 'Personal',
        tags: ['ops'],
        pinned: false,
        archived: true,
        folderId: 'f1',
      },
      error: null,
    });

    const created = { id: 'n-new', title: 'Draft', content: 'v1', category: 'Work', tags: ['api'] };
    const edited = { ...created, title: 'Final', content: 'v2' };
    const api = createMockApi({
      createNote: vi.fn().mockResolvedValue(created),
      updateNote: vi.fn().mockResolvedValue(edited),
    });
    const store = createNoteStore(api);

    expect(await store.addNote({ title: ' Draft ', content: 'v1', category: 'Work', tags: ['api'] })).toEqual(
      created
    );
    expect(store.notes.value).toEqual([created]);
    expect(store.hasLoaded.value).toBe(true);

    expect(await store.editNote('n-new', { title: 'Final', content: 'v2', category: 'Work' })).toEqual(
      edited
    );
    expect(store.notes.value).toEqual([edited]);
  });
});
