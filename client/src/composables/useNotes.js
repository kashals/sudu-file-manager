import { computed, readonly, ref } from 'vue';
import {
  batchArchiveNotes,
  batchDeleteNotes,
  batchMoveNotes,
  deleteNote,
  fetchNotes,
  moveNoteToFolder,
  setNoteArchived,
  setNotePinned,
} from '../services/api.js';

export const BATCH_CHUNK_SIZE = 100;

export function chunkIds(noteIds, size = BATCH_CHUNK_SIZE) {
  const chunks = [];
  for (let index = 0; index < noteIds.length; index += size) {
    chunks.push(noteIds.slice(index, index + size));
  }
  return chunks;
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
