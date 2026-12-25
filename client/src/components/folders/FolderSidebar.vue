<script setup>
import { AlertCircle, Archive, FileText, Files, Plus, RotateCw } from 'lucide-vue-next';
import { SYSTEM_VIEWS } from '../../constants/folders.js';
import { useDelayedLoading } from '../../composables/useDelayedLoading.js';
import { createNoteDropTarget } from '../../composables/useNoteDropTarget.js';
import FolderItem from './FolderItem.vue';

const FOLDER_SKELETON_SLOTS = [
  { id: 1, name: 'w-24' },
  { id: 2, name: 'w-20' },
  { id: 3, name: 'w-28' },
];

const WORKSPACE_VIEWS = [
  { key: SYSTEM_VIEWS.ALL, label: 'All Notes', icon: Files },
  { key: SYSTEM_VIEWS.UNASSIGNED, label: 'Unassigned', icon: FileText },
  { key: SYSTEM_VIEWS.ARCHIVED, label: 'Archived', icon: Archive },
];

const props = defineProps({
  folders: {
    type: Array,
    required: true,
  },
  activeView: {
    type: String,
    required: true,
  },
  activeFolderId: {
    type: String,
    default: null,
  },
  isLoading: {
    type: Boolean,
    default: false,
  },
  hasLoaded: {
    type: Boolean,
    default: true,
  },
  error: {
    type: String,
    default: null,
  },
  viewCounts: {
    type: Object,
    default: () => ({}),
  },
});

const emit = defineEmits([
  'select-view',
  'select-folder',
  'create-folder',
  'edit-folder',
  'delete-folder',
  'retry',
  'drop-notes',
  'drop-archive',
]);

const showSkeleton = useDelayedLoading(() => props.isLoading);

const unassignedDrop = createNoteDropTarget((noteIds) => {
  emit('drop-notes', { folderId: null, noteIds });
});

const archivedDrop = createNoteDropTarget((noteIds) => {
  emit('drop-archive', { noteIds });
});

const viewDropTargets = {
  [SYSTEM_VIEWS.UNASSIGNED]: unassignedDrop,
  [SYSTEM_VIEWS.ARCHIVED]: archivedDrop,
};
</script>

<template>
  <div class="flex flex-col gap-6">
    <section aria-label="Workspace views">
      <p
        class="text-xs font-medium px-2.5 m-0 mb-1.5"
        style="color: var(--text-tertiary);"
      >
        Views
      </p>

      <ul class="space-y-1 list-none p-0 m-0">
        <li
          v-for="view in WORKSPACE_VIEWS"
          :key="view.key"
          style="border-radius: var(--radius-control);"
          :class="viewDropTargets[view.key]?.isDragOver.value ? 'nav-row-drop' : ''"
          @dragenter="viewDropTargets[view.key]?.onDragEnter($event)"
          @dragover="viewDropTargets[view.key]?.onDragOver($event)"
          @dragleave="viewDropTargets[view.key]?.onDragLeave($event)"
          @drop="viewDropTargets[view.key]?.onDrop($event)"
        >
          <button
            type="button"
            class="btn-tactile nav-row w-full min-h-[44px] lg:min-h-[36px] px-2.5 flex items-center justify-between gap-2 text-left"
            style="border-radius: var(--radius-control);"
            :class="{ 'nav-row-active': activeView === view.key }"
            :aria-current="activeView === view.key ? 'page' : undefined"
            @click="emit('select-view', view.key)"
          >
            <span class="flex items-center gap-2.5 min-w-0">
              <component
                :is="view.icon"
                :size="16"
                class="shrink-0"
                :style="{ color: activeView === view.key ? 'var(--accent)' : 'var(--text-tertiary)' }"
                aria-hidden="true"
              />
              <span class="truncate text-sm">{{ view.label }}</span>
            </span>

            <span
              v-if="typeof viewCounts[view.key] === 'number'"
              class="text-xs tabular-nums shrink-0"
              :style="{ color: activeView === view.key ? 'var(--text-secondary)' : 'var(--text-tertiary)' }"
            >
              {{ viewCounts[view.key] }}
            </span>
          </button>
        </li>
      </ul>
    </section>

    <section aria-label="Folders">
      <div class="flex items-center justify-between px-2.5 mb-1.5">
        <p
          class="text-xs font-medium m-0"
          style="color: var(--text-tertiary);"
        >
          Folders
        </p>

        <button
          type="button"
          class="btn-tactile ghost-control min-w-[44px] min-h-[44px] lg:min-w-[32px] lg:min-h-[32px] -mr-2 flex items-center justify-center"
          style="border-radius: var(--radius-control);"
          aria-label="New folder"
          title="New folder"
          @click="emit('create-folder')"
        >
          <Plus :size="16" aria-hidden="true" />
        </button>
      </div>

      <ul
        v-if="showSkeleton && folders.length === 0"
        role="status"
        class="space-y-1 list-none p-0 m-0"
        aria-busy="true"
        aria-label="Loading folders"
      >
        <li
          v-for="slot in FOLDER_SKELETON_SLOTS"
          :key="slot.id"
          class="min-h-[44px] lg:min-h-[36px] px-2.5 flex items-center justify-between gap-2"
          aria-hidden="true"
        >
          <span class="flex items-center gap-2.5 min-w-0">
            <span class="w-2.5 h-2.5 rounded-full skeleton-bar shrink-0" />
            <span class="h-3 skeleton-bar" :class="slot.name" />
          </span>
          <span class="h-2.5 w-4 skeleton-bar shrink-0" />
        </li>
      </ul>

      <div
        v-else-if="error && folders.length === 0"
        role="alert"
        class="px-2.5 py-2 text-xs space-y-2"
        style="
          background-color: var(--danger-soft);
          border-radius: var(--radius-control);
        "
      >
        <div class="flex items-start gap-2">
          <AlertCircle :size="15" class="shrink-0 mt-0.5" style="color: var(--danger);" aria-hidden="true" />
          <p class="leading-snug m-0" style="color: var(--text-primary);">{{ error }}</p>
        </div>

        <button
          type="button"
          class="btn-tactile ghost-control min-h-[44px] lg:min-h-[32px] px-2 text-xs font-medium flex items-center gap-1.5"
          style="border-radius: var(--radius-control);"
          @click="emit('retry')"
        >
          <RotateCw :size="13" aria-hidden="true" />
          <span>Retry</span>
        </button>
      </div>

      <div v-else-if="!hasLoaded && folders.length === 0" class="h-11 lg:h-9" aria-hidden="true" />

      <div v-else-if="folders.length === 0" class="py-1">
        <p class="px-2.5 py-1 text-xs m-0" style="color: var(--text-tertiary);">
          No folders yet
        </p>

        <button
          type="button"
          class="btn-tactile nav-row mt-1 w-full min-h-[44px] lg:min-h-[34px] px-2.5 text-xs font-medium flex items-center gap-1.5"
          style="border-radius: var(--radius-control);"
          @click="emit('create-folder')"
        >
          <Plus :size="14" aria-hidden="true" />
          <span>Create folder</span>
        </button>
      </div>

      <div v-else class="space-y-2">
        <div
          v-if="error"
          role="alert"
          class="px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
          style="background-color: var(--danger-soft); border-radius: var(--radius-control); color: var(--text-primary);"
        >
          <span class="leading-snug min-w-0">{{ error }}</span>
          <button
            type="button"
            class="btn-tactile ghost-control min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-[32px] px-2 -my-1 shrink-0 font-medium underline"
            style="border-radius: var(--radius-control); color: var(--danger);"
            @click="emit('retry')"
          >
            Retry
          </button>
        </div>

        <ul class="space-y-1 list-none p-0 m-0">
          <FolderItem
            v-for="folder in folders"
            :key="folder.id"
            :folder="folder"
            :is-active="activeView === SYSTEM_VIEWS.FOLDER && activeFolderId === folder.id"
            @select="emit('select-folder', $event)"
            @edit="emit('edit-folder', $event)"
            @delete="emit('delete-folder', $event)"
            @drop-notes="emit('drop-notes', $event)"
          />
        </ul>
      </div>
    </section>
  </div>
</template>
