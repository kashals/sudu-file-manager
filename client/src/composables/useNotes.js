import { computed, readonly, ref } from 'vue';
import {
  AUTO_DERIVED_TITLE_MAX_LENGTH,
  DEFAULT_NOTE_CATEGORY,
  NOTE_CATEGORY_MAX_LENGTH,
  NOTE_CONTENT_MAX_LENGTH,
  NOTE_MAX_TAGS,
  NOTE_TAG_MAX_LENGTH,
  NOTE_TITLE_MAX_LENGTH,
} from '../constants/notes.js';
import { normalizeStoredContent, resolveNoteTitle } from '../utils/noteContent.js';
import {
  batchArchiveNotes,
  batchDeleteNotes,
  batchMoveNotes,
  createNote,
  deleteNote,
  fetchNotes,
  moveNoteToFolder,
  setNoteArchived,
  setNotePinned,
  updateNote,
} from '../services/api.js';

export const BATCH_CHUNK_SIZE = 100;

export function chunkIds(noteIds, size = BATCH_CHUNK_SIZE) {
  const chunks = [];
  for (let index = 0; index < noteIds.length; index += size) {
    chunks.push(noteIds.slice(index, index + size));
  }
  return chunks;
}

export function normalizeNoteTags(rawTags) {
  if (!Array.isArray(rawTags) || rawTags.length === 0) {
    return { valid: true, tags: [], error: null };
  }
  const seenLower = new Set();
  const tags = [];
  for (const rawTag of rawTags) {
    if (typeof rawTag !== 'string') {
      continue;
    }
    const trimmed = rawTag.trim();
    if (!trimmed) {
      continue;
    }
    if (trimmed.length > NOTE_TAG_MAX_LENGTH) {
      return {
        valid: false,
        tags,
        error: `Tag must not exceed ${NOTE_TAG_MAX_LENGTH} characters`,
      };
    }
    const lower = trimmed.toLowerCase();
    if (!seenLower.has(lower)) {
      seenLower.add(lower);
      tags.push(trimmed);
    }
  }
  if (tags.length > NOTE_MAX_TAGS) {
    return {
      valid: false,
      tags,
      error: `At most ${NOTE_MAX_TAGS} tags are allowed`,
    };
  }
  return { valid: true, tags, error: null };
}

export function validateNoteInput(input = {}) {
  const rawContent = typeof input.content === 'string' ? input.content : '';
  const content = normalizeStoredContent(rawContent);
  if (content.length > NOTE_CONTENT_MAX_LENGTH) {
    return {
      valid: false,
      payload: null,
      error: `Content must not exceed ${NOTE_CONTENT_MAX_LENGTH} characters`,
    };
  }
  const title = resolveNoteTitle(input.title, content, AUTO_DERIVED_TITLE_MAX_LENGTH);
  if (!title) {
    return { valid: false, payload: null, error: 'Add a title or write something in the note' };
  }
  if (title.length > NOTE_TITLE_MAX_LENGTH) {
    return {
      valid: false,
      payload: null,
      error: `Title must not exceed ${NOTE_TITLE_MAX_LENGTH} characters`,
    };
  }
  const rawCategory = typeof input.category === 'string' ? input.category.trim() : '';
  const category = rawCategory || DEFAULT_NOTE_CATEGORY;
  if (category.length > NOTE_CATEGORY_MAX_LENGTH) {
    return {
      valid: false,
      payload: null,
      error: `Category must not exceed ${NOTE_CATEGORY_MAX_LENGTH} characters`,
    };
  }
  const tagResult = normalizeNoteTags(input.tags);
  if (!tagResult.valid) {
    return { valid: false, payload: null, error: tagResult.error };
  }
  const archived = Boolean(input.archived);
  const pinned = !archived && Boolean(input.pinned);
  const folderId =
    typeof input.folderId === 'string' && input.folderId.trim() ? input.folderId.trim() : null;

  return {
    valid: true,
    payload: {
      title,
      content,
      category,
      tags: tagResult.tags,
      pinned,
      archived,
      folderId,
    },
    error: null,
  };
}

function parseValidatedNoteInput(input) {
  const result = validateNoteInput(input);
  if (!result.valid) {
    throw new Error(result.error);
  }
  return result.payload;
}

export function createNoteStore(api) {
  const notes = ref([]);
  const activeLoadCount = ref(0);
  const error = ref(null);
  const hasLoaded = ref(false);
  const activeMutationCount = ref(0);
  const isLoading = computed(() => activeLoadCount.value > 0);
  const isMutating = computed(() => activeMutationCount.value > 0);
  let latestLoadSequence = 0;

  async function runMutation(action) {
    latestLoadSequence += 1;
    activeMutationCount.value += 1;
    try {
      const outcome = await action();
      error.value = null;
      return outcome;
    } finally {
      activeMutationCount.value = Math.max(0, activeMutationCount.value - 1);
    }
  }

  async function runChunkedBatch(noteIds, executeChunk, onChunkSuccess) {
    let totalAffected = 0;
    for (const chunk of chunkIds(noteIds)) {
      const response = await executeChunk(chunk);
      onChunkSuccess?.(chunk);
      totalAffected += typeof response?.affectedCount === 'number' ? response.affectedCount : chunk.length;
    }
    return { affectedCount: totalAffected };
  }

  async function loadNotes(params = {}, { clearExisting = false, resetEmptyState = false } = {}) {
    const requestSequence = ++latestLoadSequence;
    if (clearExisting) {
      hasLoaded.value = false;
      notes.value = [];
    } else if (resetEmptyState && notes.value.length === 0) {
      hasLoaded.value = false;
    }
    activeLoadCount.value += 1;
    error.value = null;
    try {
      const list = await api.fetchNotes(params);
      if (requestSequence === latestLoadSequence) {
        notes.value = Array.isArray(list) ? list : [];
        hasLoaded.value = true;
      }
    } catch (err) {
      if (requestSequence === latestLoadSequence) {
        error.value = err?.message || 'Unable to load notes.';
        hasLoaded.value = true;
      }
    } finally {
      activeLoadCount.value = Math.max(0, activeLoadCount.value - 1);
      if (activeLoadCount.value === 0) {
        hasLoaded.value = true;
      }
    }
    return notes.value;
  }

  function replaceNote(updated) {
    notes.value = notes.value.map((note) => (note.id === updated.id ? updated : note));
    return updated;
  }

  function removeIdsFromList(noteIds) {
    const idSet = new Set(noteIds);
    notes.value = notes.value.filter((note) => !idSet.has(note.id));
  }

  function addNote(input) {
    const payload = parseValidatedNoteInput(input);
    return runMutation(async () => {
      const created = await api.createNote(payload);
      notes.value = [created, ...notes.value];
      hasLoaded.value = true;
      return created;
    });
  }

  function editNote(noteId, input) {
    const payload = parseValidatedNoteInput(input);
    return runMutation(async () => replaceNote(await api.updateNote(noteId, payload)));
  }

  function togglePin(noteId, pinned) {
    return runMutation(async () => replaceNote(await api.setNotePinned(noteId, pinned)));
  }

  function toggleArchive(noteId, archived) {
    return runMutation(async () => {
      const updated = await api.setNoteArchived(noteId, archived);
      removeIdsFromList([noteId]);
      return updated;
    });
  }

  function moveNote(noteId, folderId) {
    return runMutation(async () => replaceNote(await api.moveNoteToFolder(noteId, folderId)));
  }

  function removeNote(noteId) {
    return runMutation(async () => {
      await api.deleteNote(noteId);
      removeIdsFromList([noteId]);
    });
  }

  function archiveBatch(noteIds, archived) {
    return runMutation(() =>
      runChunkedBatch(
        noteIds,
        (chunk) => api.batchArchiveNotes(chunk, archived),
        removeIdsFromList
      )
    );
  }

  function moveBatch(noteIds, folderId) {
    const nextFolderId = folderId || null;
    return runMutation(() =>
      runChunkedBatch(
        noteIds,
        (chunk) => api.batchMoveNotes(chunk, folderId),
        (chunk) => {
          const idSet = new Set(chunk);
          notes.value = notes.value.map((note) =>
            idSet.has(note.id) ? { ...note, folderId: nextFolderId } : note
          );
        }
      )
    );
  }

  function deleteBatch(noteIds) {
    return runMutation(() =>
      runChunkedBatch(noteIds, (chunk) => api.batchDeleteNotes(chunk), removeIdsFromList)
    );
  }

  return {
    notes: readonly(notes),
    isLoading,
    error: readonly(error),
    hasLoaded: readonly(hasLoaded),
    isMutating,
    loadNotes,
    addNote,
    editNote,
    togglePin,
    toggleArchive,
    moveNote,
    removeNote,
    archiveBatch,
    moveBatch,
    deleteBatch,
  };
}

const defaultNoteStore = createNoteStore({
  fetchNotes,
  createNote,
  updateNote,
  setNotePinned,
  setNoteArchived,
  moveNoteToFolder,
  deleteNote,
  batchArchiveNotes,
  batchMoveNotes,
  batchDeleteNotes,
});

export function useNotes() {
  return defaultNoteStore;
}
