<script setup>
import { computed, nextTick, ref, useId, watch } from 'vue';
import { Archive, ArchiveRestore, FolderInput, Trash2, X } from 'lucide-vue-next';
import { usePopoverDismiss } from '../../composables/usePopoverDismiss.js';

const props = defineProps({
  selectedCount: {
    type: Number,
    required: true,
  },
  totalCount: {
    type: Number,
    required: true,
  },
  folders: {
    type: Array,
    required: true,
  },
  isArchivedView: {
    type: Boolean,
    default: false,
  },
  isMutating: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits([
  'toggle-select-all',
  'move-folder',
  'archive-selected',
  'delete-selected',
  'clear-selection',
]);

const isMoveOpen = ref(false);
const moveContainerRef = ref(null);
const moveTriggerRef = ref(null);
const movePanelId = useId();

const allSelected = computed(() => props.totalCount > 0 && props.selectedCount >= props.totalCount);

usePopoverDismiss({
  isOpen: isMoveOpen,
  containerRef: moveContainerRef,
  triggerRef: moveTriggerRef,
  onClose: () => {
    isMoveOpen.value = false;
  },
});

watch(
  () => props.isMutating,
  (mutating) => {
    if (mutating) {
      isMoveOpen.value = false;
    }
  }
);

function handleMoveSelection(folderId, event) {
  isMoveOpen.value = false;
  if (event?.detail === 0) {
    nextTick(() => {
      if (moveTriggerRef.value?.isConnected !== false) {
        moveTriggerRef.value?.focus?.();
      }
    });
  }
  emit('move-folder', folderId);
}
</script>

<template>
  <div
    role="region"
    aria-label="Batch actions"
    class="w-full sm:w-auto max-w-full px-3.5 py-2 border flex flex-wrap items-center justify-between gap-2 sm:gap-3"
    style="
      background-color: var(--surface-elevated);
      border-color: var(--border-strong);
      border-radius: var(--radius-card);
      box-shadow: var(--shadow-modal);
      color: var(--text-primary);
    "
  >
    <div class="flex items-center gap-2">
      <span class="text-sm font-medium tabular-nums">
        {{ selectedCount }} selected
      </span>

      <button
        type="button"
        class="btn-tactile ghost-control min-h-[44px] lg:min-h-[32px] px-2.5 text-xs font-medium"
        style="border-radius: var(--radius-control);"
        :disabled="isMutating"
        @click="emit('toggle-select-all')"
      >
        {{ allSelected ? 'Deselect all' : 'Select all' }}
      </button>
    </div>

    <span
      class="hidden sm:block h-4 w-px shrink-0"
      style="background-color: var(--border-subtle);"
      aria-hidden="true"
    />

    <div class="flex flex-wrap items-center gap-1">
      <div ref="moveContainerRef" class="relative">
        <button
          ref="moveTriggerRef"
          type="button"
          class="btn-tactile ghost-control min-h-[44px] lg:min-h-[32px] px-2.5 text-xs font-medium flex items-center gap-1.5"
          style="border-radius: var(--radius-control);"
          :aria-expanded="isMoveOpen"
          :aria-controls="movePanelId"
          aria-haspopup="true"
          :disabled="isMutating"
          @click="isMoveOpen = !isMoveOpen"
        >
          <FolderInput :size="14" aria-hidden="true" />
          <span>Move</span>
        </button>

        <Transition name="popover-fade">
          <div
            v-if="isMoveOpen"
            :id="movePanelId"
            role="region"
            aria-label="Move notes to folder"
            class="absolute bottom-full mb-2 left-0 sm:left-auto sm:right-0 z-30 w-52 max-w-[calc(100vw-2rem)] max-h-64 overflow-y-auto p-1.5 space-y-0.5"
            style="
              background-color: var(--surface-elevated);
              border-radius: var(--radius-card);
              box-shadow: var(--shadow-modal);
              color: var(--text-primary);
            "
          >
            <button
              type="button"
              class="btn-tactile nav-row w-full min-h-[44px] lg:min-h-[34px] px-2.5 text-sm text-left flex items-center"
              style="border-radius: var(--radius-control);"
              :disabled="isMutating"
              @click="handleMoveSelection(null, $event)"
            >
              Unassigned
            </button>

            <button
              v-for="folder in folders"
              :key="folder.id"
              type="button"
              class="btn-tactile nav-row w-full min-h-[44px] lg:min-h-[34px] px-2.5 text-sm text-left flex items-center gap-2"
              style="border-radius: var(--radius-control);"
              :disabled="isMutating"
              @click="handleMoveSelection(folder.id, $event)"
            >
              <span
                class="w-2.5 h-2.5 rounded-full shrink-0"
                :style="{ backgroundColor: folder.color }"
                aria-hidden="true"
              />
              <span class="truncate">{{ folder.name }}</span>
            </button>
          </div>
        </Transition>
      </div>

      <button
        type="button"
        class="btn-tactile ghost-control min-h-[44px] lg:min-h-[32px] px-2.5 text-xs font-medium flex items-center gap-1.5"
        style="border-radius: var(--radius-control);"
        :disabled="isMutating"
        @click="emit('archive-selected')"
      >
        <ArchiveRestore v-if="isArchivedView" :size="14" aria-hidden="true" />
        <Archive v-else :size="14" aria-hidden="true" />
        <span>{{ isArchivedView ? 'Restore' : 'Archive' }}</span>
      </button>

      <button
        type="button"
        class="btn-tactile ghost-control min-h-[44px] lg:min-h-[32px] px-2.5 text-xs font-medium flex items-center gap-1.5"
        style="border-radius: var(--radius-control); color: var(--danger);"
        :disabled="isMutating"
        @click="emit('delete-selected')"
      >
        <Trash2 :size="14" aria-hidden="true" />
        <span>Delete</span>
      </button>

      <button
        type="button"
        class="btn-tactile ghost-control min-w-[44px] min-h-[44px] lg:min-w-[32px] lg:min-h-[32px] flex items-center justify-center"
        style="border-radius: var(--radius-control);"
        aria-label="Clear selection"
        :disabled="isMutating"
        @click="emit('clear-selection')"
      >
        <X :size="15" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>
