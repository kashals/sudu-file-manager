<script setup>
import { computed, nextTick, ref, useId, watch } from 'vue';
import {
  Archive,
  ArchiveRestore,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FilePenLine,
  FolderInput,
  Pin,
  PinOff,
  Square,
  Trash2,
  X,
} from 'lucide-vue-next';
import { useDialogFocus } from '../../composables/useDialogFocus.js';

const props = defineProps({
  isOpen: {
    type: Boolean,
    required: true,
  },
  note: {
    type: Object,
    default: null,
  },
  folders: {
    type: Array,
    required: true,
  },
  isSelected: {
    type: Boolean,
    default: false,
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
  'close',
  'open',
  'toggle-pin',
  'move-folder',
  'toggle-select',
  'toggle-archive',
  'delete',
]);

const sheetRef = ref(null);
const titleId = useId();
const view = ref('actions');

const currentFolderName = computed(() => {
  if (!props.note?.folderId) {
    return 'Unassigned';
  }
  const match = props.folders.find((folder) => folder.id === props.note.folderId);
  return match ? match.name : 'Unassigned';
});

const sheetTitle = computed(() =>
  view.value === 'move' ? 'Move to folder' : props.note?.title || 'Note actions'
);

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      view.value = 'actions';
    }
  }
);

function handleEscape() {
  if (props.isMutating) {
    return;
  }
  if (view.value === 'move') {
    view.value = 'actions';
    nextTick(() => {
      sheetRef.value?.focus?.();
    });
    return;
  }
  emit('close');
}

function handleBackdropClose() {
  if (!props.isMutating) {
    emit('close');
  }
}

useDialogFocus({
  isOpen: () => props.isOpen,
  containerRef: sheetRef,
  onClose: handleEscape,
  canClose: () => !props.isMutating,
});
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="isOpen && note"
        class="fixed inset-0 z-50 flex items-end lg:items-center justify-center p-0 lg:p-4"
        style="background-color: var(--backdrop);"
        @click.self="handleBackdropClose"
      >
        <Transition name="sheet-slide" appear>
          <div
            v-if="isOpen && note"
            ref="sheetRef"
            role="dialog"
            aria-modal="true"
            tabindex="-1"
            :aria-labelledby="titleId"
            class="w-full lg:max-w-[340px] max-h-[82dvh] flex flex-col overflow-hidden rounded-t-[14px] lg:rounded-[14px] pb-4 lg:pb-2"
            style="
              background-color: var(--surface-elevated);
              box-shadow: var(--shadow-modal);
              color: var(--text-primary);
            "
          >
            <div class="lg:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
              <span
                class="w-9 h-1 rounded-full"
                style="background-color: var(--border-strong);"
              />
            </div>

            <div
              class="flex items-center justify-between gap-2 px-4 py-2.5 border-b shrink-0"
              style="border-color: var(--border-subtle);"
            >
              <div class="flex items-center gap-1.5 min-w-0">
                <button
                  v-if="view === 'move'"
                  type="button"
                  class="btn-tactile ghost-control min-w-[44px] min-h-[44px] lg:min-w-[30px] lg:min-h-[30px] -ml-2 lg:ml-0 flex items-center justify-center shrink-0"
                  style="border-radius: var(--radius-control);"
                  aria-label="Back to note actions"
                  @click="view = 'actions'"
                >
                  <ChevronLeft :size="16" aria-hidden="true" />
                </button>

                <h2 :id="titleId" class="text-sm font-semibold m-0 truncate">
                  {{ sheetTitle }}
                </h2>
              </div>

              <button
                type="button"
                class="btn-tactile ghost-control min-w-[44px] min-h-[44px] lg:min-w-[30px] lg:min-h-[30px] -mr-2 flex items-center justify-center shrink-0"
                style="border-radius: var(--radius-control);"
                aria-label="Close action menu"
                :disabled="isMutating"
                @click="handleBackdropClose"
              >
                <X :size="16" aria-hidden="true" />
              </button>
            </div>

            <div v-if="view === 'actions'" class="p-2 overflow-y-auto space-y-0.5">
              <button
                data-initial-focus
                type="button"
                class="btn-tactile nav-row w-full min-h-[48px] lg:min-h-[38px] px-3 flex items-center gap-3 text-sm font-medium text-left"
                style="border-radius: var(--radius-control);"
                :disabled="isMutating"
                @click="emit('open', note)"
              >
                <FilePenLine :size="16" class="shrink-0" style="color: var(--text-tertiary);" aria-hidden="true" />
                <span>Open note</span>
              </button>

              <button
                v-if="!isArchivedView && !note.archived"
                type="button"
                class="btn-tactile nav-row w-full min-h-[48px] lg:min-h-[38px] px-3 flex items-center gap-3 text-sm text-left"
                style="border-radius: var(--radius-control);"
                :disabled="isMutating"
                @click="emit('toggle-pin', note)"
              >
                <PinOff v-if="note.pinned" :size="16" class="shrink-0" style="color: var(--accent);" aria-hidden="true" />
                <Pin v-else :size="16" class="shrink-0" style="color: var(--text-tertiary);" aria-hidden="true" />
                <span>{{ note.pinned ? 'Unpin note' : 'Pin note' }}</span>
              </button>

              <button
                type="button"
                class="btn-tactile nav-row w-full min-h-[48px] lg:min-h-[38px] px-3 flex items-center justify-between gap-2 text-sm text-left"
                style="border-radius: var(--radius-control);"
                :disabled="isMutating"
                @click="view = 'move'"
              >
                <span class="flex items-center gap-3 min-w-0">
                  <FolderInput :size="16" class="shrink-0" style="color: var(--text-tertiary);" aria-hidden="true" />
                  <span>Move to folder</span>
                </span>
                <span class="flex items-center gap-1 text-xs shrink-0 max-w-[120px]" style="color: var(--text-muted);">
                  <span class="truncate">{{ currentFolderName }}</span>
                  <ChevronRight :size="14" class="shrink-0" aria-hidden="true" />
                </span>
              </button>

              <button
                type="button"
                class="btn-tactile nav-row w-full min-h-[48px] lg:min-h-[38px] px-3 flex items-center gap-3 text-sm text-left"
                style="border-radius: var(--radius-control);"
                :disabled="isMutating"
                @click="emit('toggle-select', note.id)"
              >
                <CheckSquare
                  v-if="isSelected"
                  :size="16"
                  class="shrink-0"
                  style="color: var(--accent);"
                  aria-hidden="true"
                />
                <Square v-else :size="16" class="shrink-0" style="color: var(--text-tertiary);" aria-hidden="true" />
                <span>{{ isSelected ? 'Deselect note' : 'Select note' }}</span>
              </button>

              <button
                type="button"
                class="btn-tactile nav-row w-full min-h-[48px] lg:min-h-[38px] px-3 flex items-center gap-3 text-sm text-left"
                style="border-radius: var(--radius-control);"
                :disabled="isMutating"
                @click="emit('toggle-archive', note)"
              >
                <ArchiveRestore
                  v-if="isArchivedView"
                  :size="16"
                  class="shrink-0"
                  style="color: var(--text-tertiary);"
                  aria-hidden="true"
                />
                <Archive v-else :size="16" class="shrink-0" style="color: var(--text-tertiary);" aria-hidden="true" />
                <span>{{ isArchivedView ? 'Restore note' : 'Archive note' }}</span>
              </button>

              <div class="my-1 border-t" style="border-color: var(--border-subtle);" />

              <button
                type="button"
                class="btn-tactile nav-row w-full min-h-[48px] lg:min-h-[38px] px-3 flex items-center gap-3 text-sm text-left"
                style="border-radius: var(--radius-control); color: var(--danger);"
                :disabled="isMutating"
                @click="emit('delete', note)"
              >
                <Trash2 :size="16" class="shrink-0" aria-hidden="true" />
                <span>Delete note</span>
              </button>
            </div>

            <div v-else class="p-2 overflow-y-auto space-y-0.5">
              <button
                data-initial-focus
                type="button"
                class="btn-tactile nav-row w-full min-h-[48px] lg:min-h-[38px] px-3 flex items-center justify-between gap-2 text-sm text-left"
                :class="{ 'popover-option-active': !note.folderId }"
                style="border-radius: var(--radius-control);"
                :disabled="isMutating"
                @click="emit('move-folder', null)"
              >
                <span>Unassigned</span>
                <Check v-if="!note.folderId" :size="15" style="color: var(--accent);" aria-hidden="true" />
              </button>

              <button
                v-for="folder in folders"
                :key="folder.id"
                type="button"
                class="btn-tactile nav-row w-full min-h-[48px] lg:min-h-[38px] px-3 flex items-center justify-between gap-2 text-sm text-left"
                :class="{ 'popover-option-active': note.folderId === folder.id }"
                style="border-radius: var(--radius-control);"
                :disabled="isMutating"
                @click="emit('move-folder', folder.id)"
              >
                <span class="flex items-center gap-2.5 min-w-0">
                  <span
                    class="w-2.5 h-2.5 rounded-full shrink-0"
                    :style="{ backgroundColor: folder.color }"
                    aria-hidden="true"
                  />
                  <span class="truncate">{{ folder.name }}</span>
                </span>
                <Check
                  v-if="note.folderId === folder.id"
                  :size="15"
                  class="shrink-0"
                  style="color: var(--accent);"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
