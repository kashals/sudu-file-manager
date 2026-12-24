<script setup>
import { ref } from 'vue';
import { ArrowUpDown, Calendar, LayoutGrid, List, Search, X } from 'lucide-vue-next';
import { DATE_FILTER_OPTIONS, NOTE_SORT_OPTIONS, VIEW_MODES } from '../../constants/notes.js';
import FilterPopover from './FilterPopover.vue';
import OptionPopover from './OptionPopover.vue';

const VIEW_OPTIONS = [
  { value: VIEW_MODES.GRID, label: 'Grid view', icon: LayoutGrid },
  { value: VIEW_MODES.LIST, label: 'List view', icon: List },
];

defineProps({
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
  sortBy: {
    type: String,
    default: 'updated_desc',
  },
  viewMode: {
    type: String,
    default: VIEW_MODES.GRID,
  },
  categories: {
    type: Array,
    required: true,
  },
  tags: {
    type: Array,
    required: true,
  },
});

const emit = defineEmits([
  'update:searchQuery',
  'update:selectedCategories',
  'update:selectedTags',
  'update:selectedDateRange',
  'update:sortBy',
  'update:viewMode',
]);

const searchInputRef = ref(null);

function focusSearch() {
  searchInputRef.value?.focus?.();
}

function clearSearch() {
  emit('update:searchQuery', '');
  focusSearch();
}

defineExpose({ focusSearch });
</script>

<template>
  <div class="flex flex-col md:flex-row md:items-center gap-2">
    <div class="relative flex-1 min-w-0">
      <Search
        :size="15"
        class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
        style="color: var(--text-tertiary);"
        aria-hidden="true"
      />

      <input
        ref="searchInputRef"
        :value="searchQuery"
        type="text"
        autocomplete="off"
        aria-label="Search notes"
        placeholder="Search notes"
        class="field-input w-full min-h-[44px] lg:min-h-[36px] pl-9 pr-11 lg:pr-9 text-sm border"
        style="border-radius: var(--radius-control);"
        @input="emit('update:searchQuery', $event.target.value)"
      />

      <button
        v-if="searchQuery"
        type="button"
        class="btn-tactile ghost-control absolute right-0 top-0 bottom-0 min-w-[44px] lg:min-w-[36px] flex items-center justify-center"
        style="border-radius: var(--radius-control);"
        aria-label="Clear search"
        @click="clearSearch"
      >
        <X :size="15" aria-hidden="true" />
      </button>
    </div>

    <div class="flex items-center justify-between md:justify-end gap-1.5 shrink-0">
      <div class="flex items-center gap-1">
        <FilterPopover
          :categories="categories"
          :tags="tags"
          :selected-categories="selectedCategories"
          :selected-tags="selectedTags"
          @update:selected-categories="emit('update:selectedCategories', $event)"
          @update:selected-tags="emit('update:selectedTags', $event)"
        />

        <OptionPopover
          :model-value="selectedDateRange"
          :options="DATE_FILTER_OPTIONS"
          aria-label="Date filter"
          panel-title="Date"
          default-value="all"
          align="auto"
          @update:model-value="emit('update:selectedDateRange', $event)"
        >
          <template #icon>
            <Calendar :size="15" aria-hidden="true" />
          </template>
        </OptionPopover>

        <OptionPopover
          :model-value="sortBy"
          :options="NOTE_SORT_OPTIONS"
          aria-label="Sort notes"
          panel-title="Sort by"
          default-value="updated_desc"
          align="auto"
          @update:model-value="emit('update:sortBy', $event)"
        >
          <template #icon>
            <ArrowUpDown :size="15" aria-hidden="true" />
          </template>
        </OptionPopover>
      </div>

      <span
        class="hidden md:block h-4 w-px mx-1 shrink-0"
        style="background-color: var(--border-subtle);"
        aria-hidden="true"
      />

      <div role="group" aria-label="View mode" class="flex items-center gap-1 shrink-0">
        <button
          v-for="option in VIEW_OPTIONS"
          :key="option.value"
          type="button"
          class="btn-tactile ghost-control w-[44px] h-[44px] lg:w-[34px] lg:h-[34px] relative flex items-center justify-center"
          style="border-radius: var(--radius-control);"
          :style="{ color: viewMode === option.value ? 'var(--text-primary)' : undefined }"
          :aria-pressed="viewMode === option.value"
          :aria-label="option.label"
          :title="option.label"
          @click="emit('update:viewMode', option.value)"
        >
          <component :is="option.icon" :size="15" aria-hidden="true" />
          <span
            v-if="viewMode === option.value"
            class="absolute bottom-1.5 lg:bottom-1 w-3.5 h-[2px] rounded-full pointer-events-none"
            style="background-color: var(--accent);"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  </div>
</template>
