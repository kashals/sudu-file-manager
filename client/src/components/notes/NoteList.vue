<script setup>
import { computed } from 'vue';
import { AlertCircle, FileText, RotateCw, Search } from 'lucide-vue-next';
import { VIEW_MODES } from '../../constants/notes.js';
import { useDelayedLoading } from '../../composables/useDelayedLoading.js';
import { describeActiveFilters } from '../../composables/useNoteFilters.js';
import NoteCard from './NoteCard.vue';

const SKELETON_SLOTS = [
  { id: 1, title: 'w-3/5', line1: 'w-full', line2: 'w-4/5', line3: 'w-2/3', folder: 'w-14', category: 'w-11' },
  { id: 2, title: 'w-1/2', line1: 'w-11/12', line2: 'w-3/4', line3: null, folder: null, category: 'w-12' },
  { id: 3, title: 'w-2/3', line1: 'w-full', line2: 'w-5/6', line3: 'w-1/2', folder: 'w-16', category: 'w-10' },
  { id: 4, title: 'w-5/12', line1: 'w-10/12', line2: 'w-2/3', line3: null, folder: 'w-12', category: 'w-14' },
  { id: 5, title: 'w-7/12', line1: 'w-full', line2: 'w-11/12', line3: 'w-3/5', folder: null, category: 'w-11' },
  { id: 6, title: 'w-1/2', line1: 'w-5/6', line2: 'w-3/5', line3: null, folder: 'w-14', category: 'w-12' },
];

const props = defineProps({
  notes: {
    type: Array,
    required: true,
  },
  folders: {
    type: Array,
    required: true,
  },
  viewMode: {
    type: String,
    default: VIEW_MODES.GRID,
  },
  selectedIds: {
    type: Array,
    default: () => [],
  },
  pendingNoteIds: {
    type: Array,
    default: () => [],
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
  searchQuery: {
    type: String,
    default: '',
  },
  selectedCategories: {
    type: Array,
    default: () => [],
  },
  selectedTags: {
    type: Array,
    default: () => [],
  },
  selectedDateRange: {
    type: String,
    default: 'all',
  },
  isArchivedView: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits([
  'toggle-select',
  'toggle-pin',
  'toggle-archive',
  'delete',
  'clear-search',
  'clear-filters',
  'retry',
]);

const showSkeleton = useDelayedLoading(() => props.isLoading);

const folderMap = computed(
  () => new Map((props.folders || []).map((folder) => [folder.id, folder]))
);

const selectedIdSet = computed(() => new Set(props.selectedIds || []));
const pendingIdSet = computed(() => new Set(props.pendingNoteIds || []));
const isSelectionMode = computed(() => selectedIdSet.value.size > 0);

const layoutClasses = computed(() =>
  props.viewMode === VIEW_MODES.LIST
    ? 'flex flex-col gap-2'
    : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3'
);

const trimmedSearch = computed(() => props.searchQuery.trim());
const hasSearch = computed(() => trimmedSearch.value.length > 0);
const hasFilterCriteria = computed(
  () =>
    props.selectedCategories.length > 0
    || props.selectedTags.length > 0
    || props.selectedDateRange !== 'all'
);

const emptyTitle = computed(() => {
  if (hasSearch.value) {
    return `No results for "${trimmedSearch.value}"`;
  }
  if (hasFilterCriteria.value) {
    return 'No matching notes';
  }
  if (props.isArchivedView) {
    return 'Archive is empty';
  }
  return 'No notes yet';
});

const emptyHint = computed(() => {
  if (hasSearch.value) {
    return hasFilterCriteria.value
      ? 'No notes match this search with your active filters.'
      : 'Check the spelling or try a different keyword.';
  }
  if (hasFilterCriteria.value) {
    return describeActiveFilters({
      categories: props.selectedCategories,
      tags: props.selectedTags,
      dateRange: props.selectedDateRange,
    });
  }
  if (props.isArchivedView) {
    return 'Archived notes appear here until restored or deleted.';
  }
  return 'Notes created in this workspace will appear here.';
});
</script>

<template>
  <div
    v-if="showSkeleton && notes.length === 0"
    role="status"
    aria-busy="true"
    aria-label="Loading notes"
    :class="layoutClasses"
  >
    <div
      v-for="slot in SKELETON_SLOTS"
      :key="slot.id"
      aria-hidden="true"
      :class="
        viewMode === VIEW_MODES.LIST
          ? 'px-3.5 py-3 sm:px-4 flex flex-col gap-1.5'
          : 'p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-h-[152px]'
      "
      style="background-color: var(--surface); border-radius: var(--radius-card); box-shadow: var(--shadow-card);"
    >
      <div class="space-y-1.5 min-w-0">
        <div class="min-h-[44px] lg:min-h-[24px] flex items-center gap-2">
          <div class="min-w-[44px] min-h-[44px] lg:min-w-[24px] lg:min-h-[24px] -ml-2.5 lg:ml-0 flex items-center justify-center shrink-0">
            <div class="w-4 h-4 rounded-[4px] skeleton-bar" />
          </div>
          <div class="h-[15px] skeleton-bar" :class="slot.title" />
        </div>

        <div class="space-y-2 py-0.5">
          <div class="h-3 skeleton-bar" :class="slot.line1" />
          <template v-if="viewMode !== VIEW_MODES.LIST">
            <div class="h-3 skeleton-bar" :class="slot.line2" />
            <div v-if="slot.line3" class="h-3 skeleton-bar" :class="slot.line3" />
          </template>
        </div>
      </div>

      <div class="flex items-center justify-between gap-3 pt-0.5">
        <div class="flex items-center gap-3 min-w-0">
          <span v-if="slot.folder" class="flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full skeleton-bar shrink-0" />
            <span class="h-2.5 skeleton-bar" :class="slot.folder" />
          </span>
          <span class="h-2.5 skeleton-bar" :class="slot.category" />
        </div>
        <span class="h-2.5 w-11 skeleton-bar shrink-0" />
      </div>
    </div>
  </div>

  <div
    v-else-if="error && notes.length === 0"
    role="alert"
    class="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    style="
      background-color: var(--danger-soft);
      border-radius: var(--radius-card);
      color: var(--text-primary);
    "
  >
    <div class="flex items-start gap-2.5">
      <AlertCircle :size="17" class="shrink-0 mt-0.5" style="color: var(--danger);" aria-hidden="true" />
      <p class="text-sm m-0">{{ error }}</p>
    </div>

    <button
      type="button"
      class="btn-tactile surface-control min-h-[44px] lg:min-h-[34px] px-3.5 text-sm font-medium flex items-center justify-center gap-1.5 shrink-0"
      style="border-radius: var(--radius-control);"
      @click="emit('retry')"
    >
      <RotateCw :size="14" aria-hidden="true" />
      <span>Retry</span>
    </button>
  </div>

  <div v-else-if="!hasLoaded && notes.length === 0" class="min-h-[152px]" aria-hidden="true" />

  <div v-else-if="notes.length === 0" class="py-12 px-4 text-center max-w-sm mx-auto">
    <Search
      v-if="hasSearch"
      :size="24"
      class="mx-auto mb-3"
      style="color: var(--text-tertiary);"
      aria-hidden="true"
    />
    <FileText
      v-else
      :size="24"
      class="mx-auto mb-3"
      style="color: var(--text-tertiary);"
      aria-hidden="true"
    />
    <h3 class="text-base font-semibold m-0 break-words">{{ emptyTitle }}</h3>
    <p class="mt-1.5 text-sm mb-0" style="color: var(--text-secondary);">
      {{ emptyHint }}
    </p>

    <div
      v-if="hasSearch || hasFilterCriteria"
      class="mt-4 flex flex-wrap items-center justify-center gap-2"
    >
      <button
        v-if="hasSearch"
        type="button"
        class="btn-tactile surface-control min-h-[44px] lg:min-h-[34px] px-3.5 text-sm font-medium inline-flex items-center justify-center"
        style="border-radius: var(--radius-control);"
        @click="emit('clear-search')"
      >
        Clear search
      </button>

      <button
        v-if="hasFilterCriteria"
        type="button"
        class="btn-tactile surface-control min-h-[44px] lg:min-h-[34px] px-3.5 text-sm font-medium inline-flex items-center justify-center"
        style="border-radius: var(--radius-control);"
        @click="emit('clear-filters')"
      >
        Clear filters
      </button>
    </div>
  </div>

  <div v-else class="space-y-3">
    <div
      v-if="error"
      role="alert"
      class="px-3 py-2 flex items-center justify-between gap-2 text-xs"
      style="
        background-color: var(--danger-soft);
        border-radius: var(--radius-control);
        color: var(--text-primary);
      "
    >
      <span class="min-w-0 leading-snug">{{ error }}</span>
      <button
        type="button"
        class="btn-tactile ghost-control min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-[32px] px-2 -my-1 shrink-0 font-medium underline"
        style="border-radius: var(--radius-control); color: var(--danger);"
        @click="emit('retry')"
      >
        Retry
      </button>
    </div>

    <TransitionGroup
      tag="div"
      name="note-list"
      :aria-busy="showSkeleton || undefined"
      :class="[layoutClasses, showSkeleton ? 'opacity-65 transition-opacity duration-150' : '']"
    >
      <NoteCard
        v-for="note in notes"
        :key="note.id"
        :note="note"
        :folder="note.folderId ? folderMap.get(note.folderId) || null : null"
        :view-mode="viewMode"
        :is-selected="selectedIdSet.has(note.id)"
        :is-selection-mode="isSelectionMode"
        :is-archived-view="isArchivedView"
        :is-mutating="pendingIdSet.has(note.id)"
        @toggle-select="emit('toggle-select', $event)"
        @toggle-pin="emit('toggle-pin', $event)"
        @toggle-archive="emit('toggle-archive', $event)"
        @delete="emit('delete', $event)"
      />
    </TransitionGroup>
  </div>
</template>
