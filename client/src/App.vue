<script setup>
import { computed, onMounted, ref } from 'vue';
import AppShell from './components/layout/AppShell.vue';
import FolderSidebar from './components/folders/FolderSidebar.vue';
import FolderModal from './components/folders/FolderModal.vue';
import ConfirmModal from './components/ui/ConfirmModal.vue';
import ShortcutsModal from './components/ui/ShortcutsModal.vue';
import ToastStack from './components/ui/ToastStack.vue';
import { SYSTEM_VIEWS } from './constants/folders.js';
import { useFolders } from './composables/useFolders.js';
import { useTheme } from './composables/useTheme.js';
import { useToast } from './composables/useToast.js';
import { useKeyboardShortcuts } from './composables/useKeyboardShortcuts.js';

const { isDark, toggleTheme } = useTheme();
const { showToast } = useToast();
const {
  folders,
  isLoading: isFoldersLoading,
  error: foldersError,
  isMutating: isFolderMutating,
  loadFolders,
  addFolder,
  editFolder,
  removeFolder,
} = useFolders();

const isSidebarOpen = ref(false);
const isShortcutsOpen = ref(false);
const activeView = ref(SYSTEM_VIEWS.ALL);
const activeFolderId = ref(null);
const isFolderModalOpen = ref(false);
const editingFolder = ref(null);
const folderModalError = ref(null);
const deletingFolder = ref(null);

const activeFolder = computed(() => {
  if (activeView.value !== SYSTEM_VIEWS.FOLDER || !activeFolderId.value) {
    return null;
  }
  return folders.value.find((folder) => folder.id === activeFolderId.value) || null;
});

const sectionLabel = computed(() => {
  if (activeFolder.value) {
    return activeFolder.value.name;
  }
  if (activeView.value === SYSTEM_VIEWS.UNASSIGNED) {
    return 'Unassigned';
  }
  if (activeView.value === SYSTEM_VIEWS.ARCHIVED) {
    return 'Archived';
  }
  return 'All Notes';
});

const deleteFolderMessage = computed(() => {
  if (!deletingFolder.value) {
    return '';
  }
  return `Delete "${deletingFolder.value.name}"? Notes inside will move to Unassigned.`;
});

function formatFolderNoteCount(count) {
  return count === 1 ? '1 note' : `${count} notes`;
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
    folderModalError.value = err?.details?.[0] || err?.message || 'Unable to save folder.';
  }
}

function requestDeleteFolder(folder) {
  isSidebarOpen.value = false;
  deletingFolder.value = folder;
}

function closeDeleteFolderModal() {
  if (!isFolderMutating.value) {
    deletingFolder.value = null;
  }
}

async function handleConfirmDeleteFolder() {
  const target = deletingFolder.value;
  if (!target) {
    return;
  }
  try {
    await removeFolder(target.id);
    if (activeView.value === SYSTEM_VIEWS.FOLDER && activeFolderId.value === target.id) {
      activeView.value = SYSTEM_VIEWS.ALL;
      activeFolderId.value = null;
    }
    deletingFolder.value = null;
    showToast('Folder deleted', { variant: 'success' });
  } catch (err) {
    deletingFolder.value = null;
    showToast(err?.message || 'Unable to delete folder.', { variant: 'error' });
  }
}

function handleEscape() {
  if (isShortcutsOpen.value) {
    isShortcutsOpen.value = false;
    return true;
  }
  if (deletingFolder.value) {
    closeDeleteFolderModal();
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
  return false;
}

useKeyboardShortcuts({
  onEscape: handleEscape,
  onToggleTheme: handleToggleTheme,
  onToggleShortcuts: () => {
    if (isFolderModalOpen.value || deletingFolder.value) {
      return;
    }
    isShortcutsOpen.value = !isShortcutsOpen.value;
  },
});

onMounted(() => {
  loadFolders();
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
        :error="foldersError"
        @select-view="handleSelectView"
        @select-folder="handleSelectFolder"
        @create-folder="openCreateFolderModal"
        @edit-folder="openEditFolderModal"
        @delete-folder="requestDeleteFolder"
        @retry="loadFolders"
      />
    </template>

    <div class="max-w-5xl mx-auto">
      <div class="pb-4 border-b flex items-baseline gap-3" style="border-color: var(--border-subtle);">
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
          v-if="activeFolder"
          class="text-sm tabular-nums shrink-0"
          style="color: var(--text-tertiary);"
        >
          {{ formatFolderNoteCount(activeFolder.noteCount) }}
        </span>
      </div>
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
    :is-open="Boolean(deletingFolder)"
    title="Delete folder"
    :message="deleteFolderMessage"
    confirm-label="Delete"
    :is-submitting="isFolderMutating"
    @confirm="handleConfirmDeleteFolder"
    @cancel="closeDeleteFolderModal"
  />

  <ShortcutsModal :is-open="isShortcutsOpen" @close="isShortcutsOpen = false" />
  <ToastStack />
</template>
