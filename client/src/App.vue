<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import AppShell from './components/layout/AppShell.vue';
import FolderSidebar from './components/folders/FolderSidebar.vue';
import FolderModal from './components/folders/FolderModal.vue';
import NoteToolbar from './components/notes/NoteToolbar.vue';
import BatchActionBar from './components/notes/BatchActionBar.vue';
import NoteList from './components/notes/NoteList.vue';
import ConfirmModal from './components/ui/ConfirmModal.vue';
import ShortcutsModal from './components/ui/ShortcutsModal.vue';
import ToastStack from './components/ui/ToastStack.vue';
import { SYSTEM_VIEWS } from './constants/folders.js';
import { useFolders } from './composables/useFolders.js';
import { useNotes } from './composables/useNotes.js';
import { useNoteFilters } from './composables/useNoteFilters.js';
import { useTheme } from './composables/useTheme.js';
import { useToast } from './composables/useToast.js';
import { useKeyboardShortcuts } from './composables/useKeyboardShortcuts.js';

const { isDark, toggleTheme } = useTheme();
const { showToast } = useToast();
const {
  folders,
  isLoading: isFoldersLoading,
  hasLoaded: hasFoldersLoaded,
  error: foldersError,
  isMutating: isFolderMutating,
  loadFolders,
  addFolder,
  editFolder,
  removeFolder,
} = useFolders();

const {
  notes,
  isLoading: isNotesLoading,
  hasLoaded: hasNotesLoaded,
  error: notesError,
  isMutating: isNoteMutating,
  loadNotes,
  togglePin,
  toggleArchive,
  moveNote,
  removeNote,
  archiveBatch,
  moveBatch,
  deleteBatch,
} = useNotes();

const isSidebarOpen = ref(false);
const isShortcutsOpen = ref(false);
const activeView = ref(SYSTEM_VIEWS.ALL);
const activeFolderId = ref(null);
const isFolderModalOpen = ref(false);
const editingFolder = ref(null);
const folderModalError = ref(null);
const deletingFolder = ref(null);
const deletingNote = ref(null);
const isConfirmingBatchDelete = ref(false);
const selectedNoteIds = ref([]);
const pendingNoteIds = ref([]);
const toolbarRef = ref(null);

const {
  viewMode,
  searchQuery,
  debouncedQuery,
  selectedCategories,
  selectedTags,
  selectedDateRange,
  sortBy,
  filteredNotes,
  availableTags,
  availableCategories,
  setViewMode,
  clearSearch,
  clearOnlyFilters,
} = useNoteFilters(notes, {
  onQueryChange: ({ queryChanged } = {}) => {
    selectedNoteIds.value = [];
    refreshNotes(false, Boolean(queryChanged));
  },
});

const activeFolder = computed(() => {
  if (activeView.value !== SYSTEM_VIEWS.FOLDER || !activeFolderId.value) {
    return null;
  }
  return folders.value.find((folder) => folder.id === activeFolderId.value) || null;
});

const isArchivedView = computed(() => activeView.value === SYSTEM_VIEWS.ARCHIVED);

const sectionLabel = computed(() => {
  if (activeFolder.value) {
    return activeFolder.value.name;
  }
  if (activeView.value === SYSTEM_VIEWS.UNASSIGNED) {
    return 'Unassigned';
  }
  if (isArchivedView.value) {
    return 'Archived';
  }
  return 'All Notes';
});

function formatNoteCount(count) {
  return count === 1 ? '1 note' : `${count} notes`;
}

function extractErrorMessage(err, fallback) {
  return err?.details?.[0] || err?.message || fallback;
}

const confirmDialogState = computed(() => {
  if (deletingFolder.value) {
    return {
      isOpen: true,
      title: 'Delete folder',
      message: `Delete "${deletingFolder.value.name}"? Notes inside will move to Unassigned.`,
      isSubmitting: isFolderMutating.value,
    };
  }
  if (deletingNote.value) {
    return {
      isOpen: true,
      title: 'Delete note',
      message: `Delete "${deletingNote.value.title}"? This action cannot be undone.`,
      isSubmitting: isNoteMutating.value,
    };
  }
  if (isConfirmingBatchDelete.value) {
    const label = formatNoteCount(selectedNoteIds.value.length);
    return {
      isOpen: true,
      title: `Delete ${label}`,
      message: `Delete ${label}? This action cannot be undone.`,
      isSubmitting: isNoteMutating.value,
    };
  }
  return { isOpen: false, title: '', message: '', isSubmitting: false };
});

function buildNotesQuery() {
  return {
    archived: isArchivedView.value,
    folderId:
      activeView.value === SYSTEM_VIEWS.UNASSIGNED
        ? 'none'
        : activeView.value === SYSTEM_VIEWS.FOLDER
          ? activeFolderId.value
          : undefined,
    q: debouncedQuery.value.trim() || undefined,
    sort: sortBy.value,
  };
}

function refreshNotes(clearExisting = false, resetEmptyState = false) {
  return loadNotes(buildNotesQuery(), { clearExisting, resetEmptyState });
}

async function withPendingNote(noteId, action) {
  if (pendingNoteIds.value.includes(noteId)) {
    return undefined;
  }
  pendingNoteIds.value = [...pendingNoteIds.value, noteId];
  try {
    return await action();
  } finally {
    pendingNoteIds.value = pendingNoteIds.value.filter((id) => id !== noteId);
  }
}

async function refreshWorkspaceData(clearExisting = false) {
  await Promise.all([refreshNotes(clearExisting), loadFolders()]);
}

function handleToggleTheme() {
  const darkNow = toggleTheme();
  showToast(darkNow ? 'Dark theme enabled' : 'Light theme enabled');
}

function handleSelectView(viewKey) {
  activeView.value = viewKey;
  activeFolderId.value = null;
  isSidebarOpen.value = false;
}

function handleSelectFolder(folderId) {
  activeView.value = SYSTEM_VIEWS.FOLDER;
  activeFolderId.value = folderId;
  isSidebarOpen.value = false;
}

watch([activeView, activeFolderId], () => {
  selectedNoteIds.value = [];
  refreshNotes(true);
});

watch(folders, (nextFolders) => {
  if (
    activeView.value === SYSTEM_VIEWS.FOLDER
    && activeFolderId.value
    && !isFoldersLoading.value
    && !foldersError.value
    && !nextFolders.some((folder) => folder.id === activeFolderId.value)
  ) {
    activeView.value = SYSTEM_VIEWS.ALL;
    activeFolderId.value = null;
  }
});

watch(filteredNotes, (visibleList) => {
  const visibleIds = new Set(visibleList.map((note) => note.id));
  const pruned = selectedNoteIds.value.filter((id) => visibleIds.has(id));
  if (pruned.length !== selectedNoteIds.value.length) {
    selectedNoteIds.value = pruned;
  }
});

function openCreateFolderModal() {
  editingFolder.value = null;
  folderModalError.value = null;
  isSidebarOpen.value = false;
  isFolderModalOpen.value = true;
}

function openEditFolderModal(folder) {
  editingFolder.value = folder;
  folderModalError.value = null;
  isSidebarOpen.value = false;
  isFolderModalOpen.value = true;
}

function closeFolderModal() {
  if (!isFolderMutating.value) {
    isFolderModalOpen.value = false;
    editingFolder.value = null;
    folderModalError.value = null;
  }
}

async function handleSaveFolder(payload) {
  folderModalError.value = null;
  try {
    if (editingFolder.value) {
      await editFolder(editingFolder.value.id, payload);
      showToast('Folder updated', { variant: 'success' });
    } else {
      const created = await addFolder(payload);
      activeView.value = SYSTEM_VIEWS.FOLDER;
      activeFolderId.value = created.id;
      showToast('Folder created', { variant: 'success' });
    }
    isFolderModalOpen.value = false;
    editingFolder.value = null;
  } catch (err) {
    folderModalError.value = extractErrorMessage(err, 'Unable to save folder.');
  }
}

function requestDeleteFolder(folder) {
  isSidebarOpen.value = false;
  deletingFolder.value = folder;
}

function requestDeleteNote(note) {
  deletingNote.value = note;
}

function closeConfirmModal() {
  if (confirmDialogState.value.isSubmitting) {
    return;
  }
  deletingFolder.value = null;
  deletingNote.value = null;
  isConfirmingBatchDelete.value = false;
}

function handleConfirmDelete() {
  if (deletingFolder.value) {
    return executeDeleteFolder(deletingFolder.value);
  }
  if (deletingNote.value) {
    return executeDeleteNote(deletingNote.value);
  }
  if (isConfirmingBatchDelete.value) {
    return executeBatchDelete();
  }
  return undefined;
}

async function executeDeleteFolder(target) {
  const wasActive = activeView.value === SYSTEM_VIEWS.FOLDER && activeFolderId.value === target.id;
  try {
    await removeFolder(target.id);
    deletingFolder.value = null;
    if (wasActive) {
      activeView.value = SYSTEM_VIEWS.ALL;
      activeFolderId.value = null;
    } else {
      await refreshNotes();
    }
    showToast('Folder deleted', { variant: 'success' });
  } catch (err) {
    deletingFolder.value = null;
    showToast(extractErrorMessage(err, 'Unable to delete folder.'), { variant: 'error' });
  }
}

async function executeDeleteNote(target) {
  await withPendingNote(target.id, async () => {
    try {
      await removeNote(target.id);
      deletingNote.value = null;
      await loadFolders();
      showToast('Note deleted', { variant: 'success' });
    } catch (err) {
      deletingNote.value = null;
      showToast(extractErrorMessage(err, 'Unable to delete note.'), { variant: 'error' });
    }
  });
}

async function executeBatchDelete() {
  const ids = [...selectedNoteIds.value];
  if (ids.length === 0) {
    isConfirmingBatchDelete.value = false;
    return;
  }
  try {
    const response = await deleteBatch(ids);
    isConfirmingBatchDelete.value = false;
    selectedNoteIds.value = [];
    await loadFolders();
    showToast(`Deleted ${formatNoteCount(response.affectedCount)}`, { variant: 'success' });
  } catch (err) {
    isConfirmingBatchDelete.value = false;
    if (ids.length > 100) {
      selectedNoteIds.value = [];
      await refreshWorkspaceData();
    }
    showToast(extractErrorMessage(err, 'Unable to delete selected notes.'), { variant: 'error' });
  }
}

async function handleTogglePin(note) {
  const nextPinned = !note.pinned;
  await withPendingNote(note.id, async () => {
    try {
      await togglePin(note.id, nextPinned);
      await refreshNotes();
      showToast(nextPinned ? 'Note pinned' : 'Note unpinned');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to update pin state.'), { variant: 'error' });
    }
  });
}

async function restoreArchivedNote(noteId, wasPinned) {
  let unarchived = false;
  await withPendingNote(noteId, async () => {
    try {
      await toggleArchive(noteId, false);
      unarchived = true;
      if (wasPinned) {
        try {
          await togglePin(noteId, true);
        } catch (pinErr) {
          showToast(extractErrorMessage(pinErr, 'Note restored, but pin could not be reapplied.'), {
            variant: 'error',
          });
        }
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to restore note.'), { variant: 'error' });
    } finally {
      if (unarchived) {
        await refreshWorkspaceData();
      }
    }
  });
}

async function handleToggleArchive(note) {
  const nextArchived = !note.archived;
  const wasPinned = Boolean(note.pinned);
  await withPendingNote(note.id, async () => {
    try {
      await toggleArchive(note.id, nextArchived);
      await loadFolders();
      if (nextArchived) {
        showToast('Note archived', {
          variant: 'info',
          actionLabel: 'Undo',
          onAction: () => restoreArchivedNote(note.id, wasPinned),
        });
      } else {
        showToast('Note restored', { variant: 'success' });
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to update archive state.'), { variant: 'error' });
    }
  });
}

async function handleDropNote({ folderId, noteId }) {
  if (!notes.value.some((note) => note.id === noteId)) {
    return;
  }
  await withPendingNote(noteId, async () => {
    try {
      await moveNote(noteId, folderId);
      await refreshWorkspaceData();
      showToast('Moved note to folder', { variant: 'success' });
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to move note.'), { variant: 'error' });
    }
  });
}

function handleToggleSelectNote(noteId) {
  if (selectedNoteIds.value.includes(noteId)) {
    selectedNoteIds.value = selectedNoteIds.value.filter((id) => id !== noteId);
  } else {
    selectedNoteIds.value = [...selectedNoteIds.value, noteId];
  }
}

function handleToggleSelectAll() {
  if (filteredNotes.value.length > 0 && selectedNoteIds.value.length >= filteredNotes.value.length) {
    selectedNoteIds.value = [];
  } else {
    selectedNoteIds.value = filteredNotes.value.map((note) => note.id);
  }
}

async function handleBatchMove(folderId) {
  const ids = [...selectedNoteIds.value];
  if (ids.length === 0) {
    return;
  }
  try {
    const response = await moveBatch(ids, folderId);
    selectedNoteIds.value = [];
    await refreshWorkspaceData();
    showToast(`Moved ${formatNoteCount(response.affectedCount)}`, { variant: 'success' });
  } catch (err) {
    if (ids.length > 100) {
      selectedNoteIds.value = [];
      await refreshWorkspaceData();
    }
    showToast(extractErrorMessage(err, 'Unable to move selected notes.'), { variant: 'error' });
  }
}

async function restoreArchivedBatch(ids, pinnedIds) {
  let unarchived = false;
  try {
    await archiveBatch(ids, false);
    unarchived = true;
    if (pinnedIds.length > 0) {
      try {
        for (const id of pinnedIds) {
          await togglePin(id, true);
        }
      } catch (pinErr) {
        showToast(extractErrorMessage(pinErr, 'Notes restored, but some pins could not be reapplied.'), {
          variant: 'error',
        });
      }
    }
  } catch (err) {
    showToast(extractErrorMessage(err, 'Unable to restore selected notes.'), { variant: 'error' });
  } finally {
    if (unarchived) {
      await refreshWorkspaceData();
    }
  }
}

async function handleBatchArchive() {
  const ids = [...selectedNoteIds.value];
  if (ids.length === 0) {
    return;
  }
  const targetArchived = !isArchivedView.value;
  const pinnedIds = targetArchived
    ? notes.value.filter((note) => ids.includes(note.id) && note.pinned).map((note) => note.id)
    : [];
  try {
    const response = await archiveBatch(ids, targetArchived);
    selectedNoteIds.value = [];
    await loadFolders();
    const label = formatNoteCount(response.affectedCount);
    if (targetArchived) {
      showToast(`Archived ${label}`, {
        variant: 'info',
        actionLabel: 'Undo',
        onAction: () => restoreArchivedBatch(ids, pinnedIds),
      });
    } else {
      showToast(`Restored ${label}`, { variant: 'success' });
    }
  } catch (err) {
    if (ids.length > 100) {
      selectedNoteIds.value = [];
      await refreshWorkspaceData();
    }
    showToast(extractErrorMessage(err, 'Unable to update selected notes.'), { variant: 'error' });
  }
}

async function handleFocusSearch() {
  if (confirmDialogState.value.isOpen || isFolderModalOpen.value || isShortcutsOpen.value) {
    return;
  }
  if (isSidebarOpen.value) {
    isSidebarOpen.value = false;
    await nextTick();
  }
  toolbarRef.value?.focusSearch?.();
}

function handleEscape() {
  if (isShortcutsOpen.value) {
    isShortcutsOpen.value = false;
    return true;
  }
  if (confirmDialogState.value.isOpen) {
    closeConfirmModal();
    return true;
  }
  if (isFolderModalOpen.value) {
    closeFolderModal();
    return true;
  }
  if (isSidebarOpen.value) {
    isSidebarOpen.value = false;
    return true;
  }
  if (selectedNoteIds.value.length > 0) {
    selectedNoteIds.value = [];
    return true;
  }
  return false;
}

useKeyboardShortcuts({
  onEscape: handleEscape,
  onToggleTheme: handleToggleTheme,
  onFocusSearch: handleFocusSearch,
  onToggleShortcuts: () => {
    if (isFolderModalOpen.value || confirmDialogState.value.isOpen) {
      return;
    }
    isShortcutsOpen.value = !isShortcutsOpen.value;
  },
});

onMounted(() => {
  refreshWorkspaceData();
});
</script>

<template>
  <AppShell
    v-model:is-sidebar-open="isSidebarOpen"
    :is-dark="isDark"
    @toggle-theme="handleToggleTheme"
    @open-shortcuts="isShortcutsOpen = true"
  >
    <template #sidebar>
      <FolderSidebar
        :folders="folders"
        :active-view="activeView"
        :active-folder-id="activeFolderId"
        :is-loading="isFoldersLoading"
        :has-loaded="hasFoldersLoaded"
        :error="foldersError"
        @select-view="handleSelectView"
        @select-folder="handleSelectFolder"
        @create-folder="openCreateFolderModal"
        @edit-folder="openEditFolderModal"
        @delete-folder="requestDeleteFolder"
        @retry="loadFolders"
        @drop-note="handleDropNote"
      />
    </template>

    <div class="max-w-5xl mx-auto space-y-5">
      <div class="pb-4 border-b flex items-baseline justify-between gap-3" style="border-color: var(--border-subtle);">
        <div class="flex items-center gap-2.5 min-w-0">
          <span
            v-if="activeFolder"
            class="w-2.5 h-2.5 rounded-full shrink-0"
            :style="{ backgroundColor: activeFolder.color }"
            aria-hidden="true"
          />
          <h2 class="text-xl font-semibold m-0 truncate">{{ sectionLabel }}</h2>
        </div>

        <span
          v-if="hasNotesLoaded || filteredNotes.length > 0"
          class="text-sm tabular-nums shrink-0"
          style="color: var(--text-tertiary);"
        >
          {{ formatNoteCount(filteredNotes.length) }}
        </span>
      </div>

      <NoteToolbar
        ref="toolbarRef"
        v-model:search-query="searchQuery"
        v-model:selected-categories="selectedCategories"
        v-model:selected-tags="selectedTags"
        v-model:selected-date-range="selectedDateRange"
        v-model:sort-by="sortBy"
        :view-mode="viewMode"
        :categories="availableCategories"
        :tags="availableTags"
        @update:view-mode="setViewMode"
      />

      <BatchActionBar
        v-if="selectedNoteIds.length > 0"
        :selected-count="selectedNoteIds.length"
        :total-count="filteredNotes.length"
        :folders="folders"
        :is-archived-view="isArchivedView"
        :is-mutating="isNoteMutating"
        @toggle-select-all="handleToggleSelectAll"
        @move-folder="handleBatchMove"
        @archive-selected="handleBatchArchive"
        @delete-selected="isConfirmingBatchDelete = true"
        @clear-selection="selectedNoteIds = []"
      />

      <NoteList
        :notes="filteredNotes"
        :folders="folders"
        :view-mode="viewMode"
        :selected-ids="selectedNoteIds"
        :pending-note-ids="pendingNoteIds"
        :is-loading="isNotesLoading"
        :has-loaded="hasNotesLoaded"
        :error="notesError"
        :search-query="debouncedQuery"
        :selected-categories="selectedCategories"
        :selected-tags="selectedTags"
        :selected-date-range="selectedDateRange"
        :is-archived-view="isArchivedView"
        @toggle-select="handleToggleSelectNote"
        @toggle-pin="handleTogglePin"
        @toggle-archive="handleToggleArchive"
        @delete="requestDeleteNote"
        @clear-search="clearSearch"
        @clear-filters="clearOnlyFilters"
        @retry="refreshNotes"
      />
    </div>
  </AppShell>

  <FolderModal
    :is-open="isFolderModalOpen"
    :folder="editingFolder"
    :is-submitting="isFolderMutating"
    :server-error="folderModalError"
    @submit="handleSaveFolder"
    @clear-error="folderModalError = null"
    @close="closeFolderModal"
  />

  <ConfirmModal
    :is-open="confirmDialogState.isOpen"
    :title="confirmDialogState.title"
    :message="confirmDialogState.message"
    confirm-label="Delete"
    :is-submitting="confirmDialogState.isSubmitting"
    @confirm="handleConfirmDelete"
    @cancel="closeConfirmModal"
  />

  <ShortcutsModal :is-open="isShortcutsOpen" @close="isShortcutsOpen = false" />
  <ToastStack />
</template>
