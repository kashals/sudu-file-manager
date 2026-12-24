<script setup>
import { computed, nextTick, ref, useId } from 'vue';
import { Check, SlidersHorizontal } from 'lucide-vue-next';
import { usePopoverDismiss } from '../../composables/usePopoverDismiss.js';
import ToolbarIconButton from '../ui/ToolbarIconButton.vue';

const props = defineProps({
  categories: {
    type: Array,
    required: true,
  },
  tags: {
    type: Array,
    required: true,
  },
  selectedCategories: {
    type: Array,
    default: () => [],
  },
  selectedTags: {
    type: Array,
    default: () => [],
  },
});

const emit = defineEmits(['update:selectedCategories', 'update:selectedTags']);

const isOpen = ref(false);
const containerRef = ref(null);
const triggerRef = ref(null);
const allCategoriesRef = ref(null);
const panelId = useId();

const activeSelectionCount = computed(
  () => props.selectedCategories.length + props.selectedTags.length
);

const triggerLabel = computed(() => {
  const activeParts = [
    ...props.selectedCategories,
    ...props.selectedTags.map((tag) => `#${tag}`),
  ];
  return activeParts.length > 0 ? `Filter notes: ${activeParts.join(', ')}` : 'Filter notes';
});

usePopoverDismiss({
  isOpen,
  containerRef,
  triggerRef,
  onClose: () => {
    isOpen.value = false;
  },
});

function isItemSelected(list, value) {
  const target = String(value).trim().toLowerCase();
  return list.some((entry) => String(entry).trim().toLowerCase() === target);
}

function toggleSelection(list, value) {
  const target = String(value).trim().toLowerCase();
  const exists = list.some((entry) => String(entry).trim().toLowerCase() === target);
  return exists
    ? list.filter((entry) => String(entry).trim().toLowerCase() !== target)
    : [...list, value];
}

function clearSelections(event) {
  if (activeSelectionCount.value === 0) {
    return;
  }
  emit('update:selectedCategories', []);
  emit('update:selectedTags', []);
  if (event?.detail === 0) {
    nextTick(() => {
      allCategoriesRef.value?.focus?.();
    });
  }
}
</script>

<template>
  <div ref="containerRef" class="relative">
    <ToolbarIconButton
      ref="triggerRef"
      :label="triggerLabel"
      :badge-count="activeSelectionCount"
      :expanded="isOpen"
      :controls="panelId"
      :haspopup="true"
      @click="isOpen = !isOpen"
    >
      <SlidersHorizontal :size="15" aria-hidden="true" />
    </ToolbarIconButton>

    <Transition name="popover-fade">
      <div
        v-if="isOpen"
        :id="panelId"
        role="region"
        aria-label="Note filters"
        class="absolute left-0 md:left-auto md:right-0 mt-1.5 z-30 w-60 max-w-[calc(100vw-2rem)] max-h-[min(70vh,28rem)] overflow-y-auto p-2.5 space-y-3"
        style="
          background-color: var(--surface-elevated);
          border-radius: var(--radius-card);
          box-shadow: var(--shadow-modal);
          color: var(--text-primary);
        "
      >
        <div>
          <div class="h-11 lg:h-7 flex items-center justify-between px-2 mb-1">
            <p class="text-xs font-medium m-0" style="color: var(--text-tertiary);">
              Category
            </p>
            <button
              type="button"
              class="btn-tactile ghost-control h-11 lg:h-7 min-w-[44px] lg:min-w-0 px-2 -mr-1 text-xs font-medium flex items-center justify-center"
              style="border-radius: var(--radius-control);"
              :class="activeSelectionCount > 0 ? 'opacity-100' : 'opacity-0 pointer-events-none'"
              :disabled="activeSelectionCount === 0"
              :tabindex="activeSelectionCount > 0 ? undefined : -1"
              :aria-hidden="activeSelectionCount === 0"
              @click="clearSelections"
            >
              Clear
            </button>
          </div>

          <div class="space-y-0.5">
            <button
              ref="allCategoriesRef"
              type="button"
              class="btn-tactile nav-row w-full min-h-[44px] lg:min-h-[34px] px-2 flex items-center justify-between text-sm text-left"
              style="border-radius: var(--radius-control);"
              :class="{ 'popover-option-active': selectedCategories.length === 0 }"
              :aria-pressed="selectedCategories.length === 0"
              @click="emit('update:selectedCategories', [])"
            >
              <span>All categories</span>
              <Check v-if="selectedCategories.length === 0" :size="14" style="color: var(--accent);" aria-hidden="true" />
            </button>

            <button
              v-for="category in categories"
              :key="category"
              type="button"
              class="btn-tactile nav-row w-full min-h-[44px] lg:min-h-[34px] px-2 flex items-center justify-between text-sm text-left"
              style="border-radius: var(--radius-control);"
              :class="{ 'popover-option-active': isItemSelected(selectedCategories, category) }"
              :aria-pressed="isItemSelected(selectedCategories, category)"
              @click="emit('update:selectedCategories', toggleSelection(selectedCategories, category))"
            >
              <span class="truncate">{{ category }}</span>
              <Check
                v-if="isItemSelected(selectedCategories, category)"
                :size="14"
                class="shrink-0"
                style="color: var(--accent);"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <div v-if="tags.length > 0" class="pt-2 border-t" style="border-color: var(--border-subtle);">
          <p class="text-xs font-medium px-2 m-0 mb-1" style="color: var(--text-tertiary);">
            Tag
          </p>

          <div class="space-y-0.5">
            <button
              type="button"
              class="btn-tactile nav-row w-full min-h-[44px] lg:min-h-[34px] px-2 flex items-center justify-between text-sm text-left"
              style="border-radius: var(--radius-control);"
              :class="{ 'popover-option-active': selectedTags.length === 0 }"
              :aria-pressed="selectedTags.length === 0"
              @click="emit('update:selectedTags', [])"
            >
              <span>All tags</span>
              <Check v-if="selectedTags.length === 0" :size="14" style="color: var(--accent);" aria-hidden="true" />
            </button>

            <button
              v-for="tag in tags"
              :key="tag"
              type="button"
              class="btn-tactile nav-row w-full min-h-[44px] lg:min-h-[34px] px-2 flex items-center justify-between text-sm text-left"
              style="border-radius: var(--radius-control);"
              :class="{ 'popover-option-active': isItemSelected(selectedTags, tag) }"
              :aria-pressed="isItemSelected(selectedTags, tag)"
              @click="emit('update:selectedTags', toggleSelection(selectedTags, tag))"
            >
              <span class="truncate">#{{ tag }}</span>
              <Check
                v-if="isItemSelected(selectedTags, tag)"
                :size="14"
                class="shrink-0"
                style="color: var(--accent);"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
