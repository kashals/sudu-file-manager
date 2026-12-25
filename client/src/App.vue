<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { Plus } from 'lucide-vue-next';
import AppShell from './components/layout/AppShell.vue';
import FolderSidebar from './components/folders/FolderSidebar.vue';
import FolderModal from './components/folders/FolderModal.vue';
import NoteToolbar from './components/notes/NoteToolbar.vue';
import BatchActionBar from './components/notes/BatchActionBar.vue';
import NoteList from './components/notes/NoteList.vue';
import NoteEditorOverlay from './components/notes/NoteEditorOverlay.vue';
import NoteActionSheet from './components/notes/NoteActionSheet.vue';
import ConfirmModal from './components/ui/ConfirmModal.vue';
import PaginationBar from './components/ui/PaginationBar.vue';
import ShortcutsModal from './components/ui/ShortcutsModal.vue';
import ToastStack from './components/ui/ToastStack.vue';
import { SYSTEM_VIEWS } from './constants/folders.js';
import { NOTES_PER_PAGE } from './constants/notes.js';
import { clearNoteDraft } from './composables/useAutoSave.js';
import { isTransientWakeMessage, useBackendWakeup } from './composables/useBackendWakeup.js';
import { useFolders } from './composables/useFolders.js';
import { useNotes } from './composables/useNotes.js';
import { useNoteFilters } from './composables/useNoteFilters.js';
import { usePagination } from './composables/usePagination.js';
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
  addNote,
  editNote,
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
const isNoteModalOpen = ref(false);
const editingNote = ref(null);
const noteModalError = ref(null);
const isSavingNote = ref(false);
const isConfirmingDiscard = ref(false);
const didAutoSaveNote = ref(false);
const lastAutoCreatedFolderId = ref(null);
const actionSheetNote = ref(null);
const deletingFolder = ref(null);
const folderDeleteNoteAction = ref('unassign');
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

const {
  currentPage,
  totalItems: totalFilteredNotes,
  totalPages,
  paginatedItems,
  rangeStart,
  rangeEnd,
  pageTokens,
  goToPage,
  resetPage,
} = usePagination(filteredNotes, { pageSize: NOTES_PER_PAGE });

function handlePageChange(nextPage) {
  goToPage(nextPage);
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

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
  if (isConfirmingDiscard.value) {
    return {
      isOpen: true,
      title: 'Discard unsaved changes',
      message: 'You have unsaved changes in this note. Discard them?',
      options: [],
      confirmLabel: 'Discard',
      isSubmitting: false,
    };
  }
  if (deletingFolder.value) {
    const noteCount = Number(deletingFolder.value.noteCount) || 0;
    if (noteCount > 0) {
      const countLabel = formatNoteCount(noteCount);
      const confirmLabel =
        folderDeleteNoteAction.value === 'delete'
          ? `Delete folder & ${countLabel}`
          : folderDeleteNoteAction.value === 'archive'
            ? 'Archive notes & delete'
            : 'Move & delete';
      return {
        isOpen: true,
        title: 'Delete folder',
        message: `Delete "${deletingFolder.value.name}"? Choose what happens to ${countLabel} inside:`,
        options: [
          {
            value: 'unassign',
            label: 'Move notes to Unassigned',
            description: 'Keep all notes outside this folder',
          },
          {
            value: 'archive',
            label: `Archive ${countLabel}`,
            description: 'Move notes straight to Archived in one step',
          },
          {
            value: 'delete',
            label: `Delete ${countLabel} permanently`,
            description: 'Remove the folder and all notes inside forever',
            danger: true,
          },
        ],
        confirmLabel,
        isSubmitting: isFolderMutating.value,
      };
    }
    return {
      isOpen: true,
      title: 'Delete folder',
      message: `Delete empty folder "${deletingFolder.value.name}"?`,
      options: [],
      confirmLabel: 'Delete',
      isSubmitting: isFolderMutating.value,
    };
  }
  if (deletingNote.value) {
    return {
      isOpen: true,
      title: 'Delete note',
      message: `Delete "${deletingNote.value.title}"? This action cannot be undone.`,
      options: [],
      confirmLabel: 'Delete',
      isSubmitting: isNoteMutating.value,
    };
  }
  if (isConfirmingBatchDelete.value) {
    const label = formatNoteCount(selectedNoteIds.value.length);
    return {
      isOpen: true,
      title: `Delete ${label}`,
      message: `Delete ${label}? This action cannot be undone.`,
      options: [],
      confirmLabel: 'Delete',
      isSubmitting: isNoteMutating.value,
    };
  }
  return {
    isOpen: false,
    title: '',
    message: '',
    options: [],
    confirmLabel: 'Confirm',
    isSubmitting: false,
  };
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

const backendWakeup = useBackendWakeup({
  onReady: () => refreshWorkspaceData(),
});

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

watch(
  [
    activeView,
    activeFolderId,
    debouncedQuery,
    selectedCategories,
    selectedTags,
    selectedDateRange,
    sortBy,
  ],
  () => {
    resetPage();
  }
);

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

function openCreateNoteModal() {
  isSidebarOpen.value = false;
  actionSheetNote.value = null;
  editingNote.value = null;
  noteModalError.value = null;
  isConfirmingDiscard.value = false;
  didAutoSaveNote.value = false;
  lastAutoCreatedFolderId.value = null;
  isNoteModalOpen.value = true;
}

function openEditNoteModal(note) {
  isSidebarOpen.value = false;
  actionSheetNote.value = null;
  editingNote.value = note;
  noteModalError.value = null;
  isConfirmingDiscard.value = false;
  didAutoSaveNote.value = false;
  lastAutoCreatedFolderId.value = null;
  isNoteModalOpen.value = true;
}

async function syncWorkspaceAfterCreate(createdFolderId) {
  const targetFolderId = createdFolderId || null;
  const leavingEmptyFolderMismatch =
    activeView.value === SYSTEM_VIEWS.FOLDER && targetFolderId !== activeFolderId.value;
  const leavingUnassignedMismatch =
    activeView.value === SYSTEM_VIEWS.UNASSIGNED && Boolean(targetFolderId);
  if (isArchivedView.value || leavingEmptyFolderMismatch || leavingUnassignedMismatch) {
    activeView.value = targetFolderId ? SYSTEM_VIEWS.FOLDER : SYSTEM_VIEWS.ALL;
    activeFolderId.value = targetFolderId;
    await loadFolders();
    return;
  }
  await refreshWorkspaceData();
}

async function closeNoteModal() {
  if (isSavingNote.value) {
    return;
  }
  const shouldRefresh = didAutoSaveNote.value;
  const autoCreatedFolder = lastAutoCreatedFolderId.value;
  isNoteModalOpen.value = false;
  isConfirmingDiscard.value = false;
  editingNote.value = null;
  noteModalError.value = null;
  didAutoSaveNote.value = false;
  lastAutoCreatedFolderId.value = null;
  if (shouldRefresh) {
    if (autoCreatedFolder !== null) {
      await syncWorkspaceAfterCreate(autoCreatedFolder);
    } else {
      await refreshWorkspaceData();
    }
  }
}

async function confirmDiscardEditor() {
  isConfirmingDiscard.value = false;
  if (!editingNote.value) {
    clearNoteDraft();
  }
  await closeNoteModal();
}

async function handleCloseSavedNote() {
  if (isSavingNote.value) {
    return;
  }
  await closeNoteModal();
  showToast('Note saved', { variant: 'success' });
}

async function handleAutoSaveNote(noteId, payload) {
  const existingNote = notes.value.find((note) => note.id === noteId);
  const previousFolderId = existingNote?.folderId || null;
  const nextFolderId = payload.folderId || null;
  const updated = await editNote(noteId, payload);
  didAutoSaveNote.value = true;
  if (lastAutoCreatedFolderId.value !== null) {
    lastAutoCreatedFolderId.value = nextFolderId || '';
  }
  noteModalError.value = null;
  if (previousFolderId !== nextFolderId) {
    await loadFolders();
  }
  return updated;
}

async function handleAutoCreateNote(payload) {
  const created = await addNote(payload);
  didAutoSaveNote.value = true;
  lastAutoCreatedFolderId.value = created?.folderId || '';
  noteModalError.value = null;
  await loadFolders();
  return created;
}

async function handleSaveNote({ mode, noteId, payload }) {
  noteModalError.value = null;
  isSavingNote.value = true;
  try {
    if (mode === 'edit' && noteId) {
      const autoCreatedFolder = lastAutoCreatedFolderId.value;
      await editNote(noteId, payload);
      didAutoSaveNote.value = false;
      lastAutoCreatedFolderId.value = null;
      isNoteModalOpen.value = false;
      editingNote.value = null;
      if (autoCreatedFolder !== null) {
        await syncWorkspaceAfterCreate(payload.folderId || null);
      } else {
        await refreshWorkspaceData();
      }
      showToast('Note saved', { variant: 'success' });
      return;
    }
    const created = await addNote(payload);
    clearNoteDraft();
    didAutoSaveNote.value = false;
    lastAutoCreatedFolderId.value = null;
    isNoteModalOpen.value = false;
    editingNote.value = null;
    await syncWorkspaceAfterCreate(created?.folderId || null);
    showToast('Note created', { variant: 'success' });
  } catch (err) {
    noteModalError.value = extractErrorMessage(err, 'Unable to save note.');
  } finally {
    isSavingNote.value = false;
  }
}

function requestDeleteFolder(folder) {
  isSidebarOpen.value = false;
  folderDeleteNoteAction.value = 'unassign';
  deletingFolder.value = folder;
}

function requestDeleteNote(note) {
  deletingNote.value = note;
}

function closeConfirmModal() {
  if (confirmDialogState.value.isSubmitting) {
    return;
  }
  isConfirmingDiscard.value = false;
  deletingFolder.value = null;
  folderDeleteNoteAction.value = 'unassign';
  deletingNote.value = null;
  isConfirmingBatchDelete.value = false;
}

function handleConfirmAction() {
  if (isConfirmingDiscard.value) {
    return confirmDiscardEditor();
  }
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
  const noteAction = Number(target.noteCount) > 0 ? folderDeleteNoteAction.value : 'unassign';
  try {
    await removeFolder(target.id, noteAction);
    deletingFolder.value = null;
    folderDeleteNoteAction.value = 'unassign';
    selectedNoteIds.value = [];
    if (wasActive) {
      activeView.value = SYSTEM_VIEWS.ALL;
      activeFolderId.value = null;
    } else {
      await refreshNotes();
    }
    const toastMessage =
      noteAction === 'delete'
        ? 'Folder and notes deleted'
        : noteAction === 'archive'
          ? 'Folder deleted and notes archived'
          : 'Folder deleted';
    showToast(toastMessage, { variant: 'success' });
  } catch (err) {
    deletingFolder.value = null;
    folderDeleteNoteAction.value = 'unassign';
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

async function moveSingleNote(noteId, folderId) {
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

function resolveFolderLabel(folderId) {
  if (!folderId) {
    return 'Unassigned';
  }
  return folders.value.find((folder) => folder.id === folderId)?.name || 'folder';
}

async function moveBatchIds(ids, folderId) {
  if (ids.length === 0) {
    return;
  }
  try {
    const response = await moveBatch(ids, folderId);
    selectedNoteIds.value = [];
    await refreshWorkspaceData();
    showToast(`Moved ${formatNoteCount(response.affectedCount)} to ${resolveFolderLabel(folderId)}`, {
      variant: 'success',
    });
  } catch (err) {
    if (ids.length > 100) {
      selectedNoteIds.value = [];
      await refreshWorkspaceData();
    }
    showToast(extractErrorMessage(err, 'Unable to move selected notes.'), { variant: 'error' });
  }
}

async function handleDropNotes({ folderId, noteIds }) {
  const targetFolderId = folderId || null;
  const movableIds = noteIds.filter((id) => {
    const match = notes.value.find((note) => note.id === id);
    return match && (match.folderId || null) !== targetFolderId;
  });
  if (movableIds.length === 0) {
    return;
  }
  if (movableIds.length === 1) {
    selectedNoteIds.value = selectedNoteIds.value.filter((id) => id !== movableIds[0]);
    await moveSingleNote(movableIds[0], targetFolderId);
    return;
  }
  await moveBatchIds(movableIds, targetFolderId);
}

async function handleDropArchive({ noteIds }) {
  if (isArchivedView.value) {
    return;
  }
  const validNotes = noteIds
    .map((id) => notes.value.find((note) => note.id === id))
    .filter(Boolean);
  if (validNotes.length === 0) {
    return;
  }
  if (validNotes.length === 1) {
    selectedNoteIds.value = selectedNoteIds.value.filter((id) => id !== validNotes[0].id);
    await handleToggleArchive(validNotes[0]);
    return;
  }
  await archiveNoteIds(validNotes.map((note) => note.id));
}

function openNoteActionSheet(note) {
  if (actionSheetNote.value?.id === note.id) {
    return;
  }
  actionSheetNote.value = note;
}

function closeNoteActionSheet() {
  if (!isNoteMutating.value) {
    actionSheetNote.value = null;
  }
}

function handleActionSheetOpen(note) {
  actionSheetNote.value = null;
  openEditNoteModal(note);
}

function handleActionSheetTogglePin(note) {
  actionSheetNote.value = null;
  handleTogglePin(note);
}

async function handleActionSheetMoveFolder(folderId) {
  const target = actionSheetNote.value;
  if (!target) {
    return;
  }
  actionSheetNote.value = null;
  await moveSingleNote(target.id, folderId);
}

function handleActionSheetToggleSelect(noteId) {
  actionSheetNote.value = null;
  handleToggleSelectNote(noteId);
}

function handleActionSheetToggleArchive(note) {
  actionSheetNote.value = null;
  handleToggleArchive(note);
}

function handleActionSheetDelete(note) {
  actionSheetNote.value = null;
  requestDeleteNote(note);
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

function handleBatchMove(folderId) {
  return moveBatchIds([...selectedNoteIds.value], folderId);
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

async function archiveNoteIds(ids) {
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

function handleBatchArchive() {
  return archiveNoteIds([...selectedNoteIds.value]);
}

const showMobileFab = computed(
  () =>
    !isNoteModalOpen.value
    && !isSidebarOpen.value
    && !actionSheetNote.value
    && !isFolderModalOpen.value
    && !isShortcutsOpen.value
    && !confirmDialogState.value.isOpen
    && selectedNoteIds.value.length === 0
);

function hasOpenModal() {
  return (
    confirmDialogState.value.isOpen
    || isFolderModalOpen.value
    || isNoteModalOpen.value
    || Boolean(actionSheetNote.value)
    || isShortcutsOpen.value
  );
}

async function handleFocusSearch() {
  if (hasOpenModal()) {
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
  if (selectedNoteIds.value.length > 0 && !isNoteModalOpen.value && !actionSheetNote.value) {
    selectedNoteIds.value = [];
    return true;
  }
  return false;
}

useKeyboardShortcuts({
  onEscape: handleEscape,
  onToggleTheme: handleToggleTheme,
  onFocusSearch: handleFocusSearch,
  onNewNote: () => {
    if (!hasOpenModal()) {
      openCreateNoteModal();
    }
  },
  onToggleShortcuts: () => {
    if (confirmDialogState.value.isOpen || isFolderModalOpen.value || isNoteModalOpen.value || actionSheetNote.value) {
      return;
    }
    isShortcutsOpen.value = !isShortcutsOpen.value;
  },
});

onMounted(async () => {
  await refreshWorkspaceData();
  if (
    notes.value.length === 0
    && folders.value.length === 0
    && (isTransientWakeMessage(notesError.value) || isTransientWakeMessage(foldersError.value))
  ) {
    backendWakeup.start();
  }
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
        :is-loading="isFoldersLoading || backendWakeup.isWaking.value"
        :has-loaded="hasFoldersLoaded"
        :error="backendWakeup.isWaking.value ? null : foldersError"
        @select-view="handleSelectView"
        @select-folder="handleSelectFolder"
        @create-folder="openCreateFolderModal"
        @edit-folder="openEditFolderModal"
        @delete-folder="requestDeleteFolder"
        @retry="loadFolders"
        @drop-notes="handleDropNotes"
        @drop-archive="handleDropArchive"
      />
    </template>

    <div class="max-w-5xl mx-auto space-y-5 pb-24 lg:pb-20">
      <div class="pb-4 border-b flex items-center justify-between gap-3" style="border-color: var(--border-subtle);">
        <div class="flex items-center gap-2.5 min-w-0">
          <span
            v-if="activeFolder"
            class="w-2.5 h-2.5 rounded-full shrink-0"
            :style="{ backgroundColor: activeFolder.color }"
            aria-hidden="true"
          />
          <h2 class="text-xl font-semibold m-0 truncate">{{ sectionLabel }}</h2>
          <span
            v-if="hasNotesLoaded || filteredNotes.length > 0"
            class="text-sm tabular-nums shrink-0"
            style="color: var(--text-tertiary);"
          >
            {{ formatNoteCount(filteredNotes.length) }}
          </span>
        </div>

        <button
          type="button"
          class="btn-tactile hidden lg:flex min-h-[34px] px-3.5 text-sm font-medium items-center justify-center gap-1.5 shrink-0"
          style="
            background-color: var(--accent);
            color: var(--accent-on);
            border-radius: var(--radius-control);
          "
          title="New note (Alt+N)"
          @click="openCreateNoteModal"
        >
          <Plus :size="15" aria-hidden="true" />
          <span>New note</span>
        </button>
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

      <div
        v-if="backendWakeup.isWaking.value"
        role="status"
        aria-live="polite"
        class="px-3.5 py-2.5 text-sm border"
        style="
          background-color: var(--surface);
          border-color: var(--border-subtle);
          border-radius: var(--radius-control);
          color: var(--text-secondary);
        "
      >
        Starting server... First load can take up to a minute on free hosting. Retrying automatically.
      </div>

      <NoteList
        :notes="paginatedItems"
        :folders="folders"
        :view-mode="viewMode"
        :selected-ids="selectedNoteIds"
        :pending-note-ids="pendingNoteIds"
        :is-loading="isNotesLoading || backendWakeup.isWaking.value"
        :has-loaded="hasNotesLoaded"
        :error="backendWakeup.isWaking.value ? null : notesError"
        :search-query="debouncedQuery"
        :selected-categories="selectedCategories"
        :selected-tags="selectedTags"
        :selected-date-range="selectedDateRange"
        :is-archived-view="isArchivedView"
        @open-note="openEditNoteModal"
        @open-actions="openNoteActionSheet"
        @toggle-select="handleToggleSelectNote"
        @toggle-pin="handleTogglePin"
        @toggle-archive="handleToggleArchive"
        @delete="requestDeleteNote"
        @clear-search="clearSearch"
        @clear-filters="clearOnlyFilters"
        @retry="refreshNotes"
      />

      <PaginationBar
        :current-page="currentPage"
        :total-pages="totalPages"
        :total-items="totalFilteredNotes"
        :range-start="rangeStart"
        :range-end="rangeEnd"
        :page-tokens="pageTokens"
        @update:page="handlePageChange"
      />
    </div>
  </AppShell>

  <Teleport to="body">
    <div
      class="fixed bottom-4 sm:bottom-5 inset-x-0 lg:pl-[260px] px-3 flex justify-center z-40 pointer-events-none"
    >
      <Transition name="batch-bar-slide">
        <BatchActionBar
          v-if="selectedNoteIds.length > 0 && !isNoteModalOpen && !isSidebarOpen"
          class="pointer-events-auto"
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
      </Transition>
    </div>

    <Transition name="toast-slide">
      <button
        v-if="showMobileFab"
        type="button"
        class="btn-tactile lg:hidden fixed bottom-5 right-5 z-30 w-14 h-14 rounded-full flex items-center justify-center"
        style="
          background-color: var(--accent);
          color: var(--accent-on);
          box-shadow: var(--shadow-modal);
        "
        aria-label="New note"
        title="New note"
        @click="openCreateNoteModal"
      >
        <Plus :size="24" :stroke-width="2.25" aria-hidden="true" />
      </button>
    </Transition>
  </Teleport>

  <FolderModal
    :is-open="isFolderModalOpen"
    :folder="editingFolder"
    :is-submitting="isFolderMutating"
    :server-error="folderModalError"
    @submit="handleSaveFolder"
    @clear-error="folderModalError = null"
    @close="closeFolderModal"
  />

  <NoteEditorOverlay
    :is-open="isNoteModalOpen"
    :note="editingNote"
    :folders="folders"
    :default-folder-id="activeView === SYSTEM_VIEWS.FOLDER ? activeFolderId : null"
    :is-submitting="isSavingNote"
    :server-error="noteModalError"
    :on-auto-save="handleAutoSaveNote"
    :on-auto-create="handleAutoCreateNote"
    @submit="handleSaveNote"
    @close-saved="handleCloseSavedNote"
    @clear-error="noteModalError = null"
    @request-discard="isConfirmingDiscard = true"
    @open-shortcuts="isShortcutsOpen = true"
    @close="closeNoteModal"
  />

  <NoteActionSheet
    :is-open="Boolean(actionSheetNote)"
    :note="actionSheetNote"
    :folders="folders"
    :is-selected="actionSheetNote ? selectedNoteIds.includes(actionSheetNote.id) : false"
    :is-archived-view="isArchivedView"
    :is-mutating="isNoteMutating"
    @close="closeNoteActionSheet"
    @open="handleActionSheetOpen"
    @toggle-pin="handleActionSheetTogglePin"
    @move-folder="handleActionSheetMoveFolder"
    @toggle-select="handleActionSheetToggleSelect"
    @toggle-archive="handleActionSheetToggleArchive"
    @delete="handleActionSheetDelete"
  />

  <ConfirmModal
    v-model:selected-option="folderDeleteNoteAction"
    :is-open="confirmDialogState.isOpen"
    :title="confirmDialogState.title"
    :message="confirmDialogState.message"
    :options="confirmDialogState.options"
    :confirm-label="confirmDialogState.confirmLabel"
    :is-submitting="confirmDialogState.isSubmitting"
    @confirm="handleConfirmAction"
    @cancel="closeConfirmModal"
  />

  <ShortcutsModal :is-open="isShortcutsOpen" @close="isShortcutsOpen = false" />
  <ToastStack />
</template>
