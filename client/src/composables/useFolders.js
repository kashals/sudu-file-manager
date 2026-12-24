import { computed, readonly, ref } from 'vue';
import {
  DEFAULT_FOLDER_COLOR,
  FOLDER_COLOR_PATTERN,
  FOLDER_NAME_MAX_LENGTH,
} from '../constants/folders.js';
import {
  createFolder,
  deleteFolder,
  fetchFolders,
  updateFolder,
} from '../services/api.js';

export function validateFolderInput(rawName, rawColor = DEFAULT_FOLDER_COLOR) {
  const name = typeof rawName === 'string' ? rawName.trim() : '';
  const colorInput =
    rawColor == null || (typeof rawColor === 'string' && !rawColor.trim())
      ? DEFAULT_FOLDER_COLOR
      : String(rawColor).trim().toLowerCase();

  if (!name) {
    return { valid: false, name, color: colorInput, error: 'Folder name is required' };
  }
  if (name.length > FOLDER_NAME_MAX_LENGTH) {
    return {
      valid: false,
      name,
      color: colorInput,
      error: `Folder name must not exceed ${FOLDER_NAME_MAX_LENGTH} characters`,
    };
  }
  if (!FOLDER_COLOR_PATTERN.test(colorInput)) {
    return { valid: false, name, color: colorInput, error: 'Color must be a 6-digit hex code' };
  }
  return { valid: true, name, color: colorInput, error: null };
}

function parseValidatedInput(input) {
  const validation = validateFolderInput(input?.name, input?.color);
  if (!validation.valid) {
    throw new Error(validation.error);
  }
  return { name: validation.name, color: validation.color };
}

export function createFolderStore(api) {
  const folders = ref([]);
  const isLoading = ref(false);
  const error = ref(null);
  const activeMutationCount = ref(0);
  const isMutating = computed(() => activeMutationCount.value > 0);

  async function runMutation(action) {
    activeMutationCount.value += 1;
    try {
      const result = await action();
      error.value = null;
      return result;
    } finally {
      activeMutationCount.value = Math.max(0, activeMutationCount.value - 1);
    }
  }

  async function loadFolders() {
    isLoading.value = true;
    error.value = null;
    try {
      const list = await api.fetchFolders();
      folders.value = Array.isArray(list) ? list : [];
      return folders.value;
    } catch (err) {
      error.value = err?.message || 'Unable to load folders.';
      return folders.value;
    } finally {
      isLoading.value = false;
    }
  }

  function addFolder(input) {
    const payload = parseValidatedInput(input);
    return runMutation(async () => {
      const created = await api.createFolder(payload);
      folders.value = [...folders.value, created];
      return created;
    });
  }

  function editFolder(folderId, input) {
    const payload = parseValidatedInput(input);
    return runMutation(async () => {
      const updated = await api.updateFolder(folderId, payload);
      folders.value = folders.value.map((folder) => (folder.id === folderId ? updated : folder));
      return updated;
    });
  }

  function removeFolder(folderId) {
    return runMutation(async () => {
      await api.deleteFolder(folderId);
      folders.value = folders.value.filter((folder) => folder.id !== folderId);
    });
  }

  return {
    folders: readonly(folders),
    isLoading: readonly(isLoading),
    error: readonly(error),
    isMutating,
    loadFolders,
    addFolder,
    editFolder,
    removeFolder,
  };
}

const defaultFolderStore = createFolderStore({
  fetchFolders,
  createFolder,
  updateFolder,
  deleteFolder,
});

export function useFolders() {
  return defaultFolderStore;
}
