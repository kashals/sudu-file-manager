<script setup>
import { useId } from 'vue';
import { Check, Plus, X } from 'lucide-vue-next';
import { NOTE_MAX_TAGS, NOTE_TAG_MAX_LENGTH, PRESET_TAGS } from '../../constants/notes.js';
import { getTagStyle } from '../../utils/tagStyles.js';
import FieldSelect from '../ui/FieldSelect.vue';

const props = defineProps({
  category: {
    type: String,
    required: true,
  },
  folderId: {
    type: String,
    default: '',
  },
  tags: {
    type: Array,
    required: true,
  },
  pinned: {
    type: Boolean,
    default: false,
  },
  autoSaveEnabled: {
    type: Boolean,
    default: true,
  },
  isArchivedNote: {
    type: Boolean,
    default: false,
  },
  categoryOptions: {
    type: Array,
    required: true,
  },
  folderOptions: {
    type: Array,
    required: true,
  },
  createdAt: {
    type: String,
    default: null,
  },
  updatedAt: {
    type: String,
    default: null,
  },
  tagDraftInput: {
    type: String,
    default: '',
  },
  tagError: {
    type: String,
    default: null,
  },
});

const emit = defineEmits([
  'update:category',
  'update:folderId',
  'update:pinned',
  'update:autoSaveEnabled',
  'update:tagDraftInput',
  'add-tag',
  'tag-keydown',
  'remove-tag',
  'toggle-preset-tag',
  'clear-tag-error',
]);

const folderSelectId = useId();
const categorySelectId = useId();
const tagInputId = useId();
const pinSwitchId = useId();
const autoSaveSwitchId = useId();

function formatTimestamp(isoValue) {
  if (!isoValue) {
    return '';
  }
  const timestamp = Date.parse(isoValue);
  if (Number.isNaN(timestamp)) {
    return '';
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

function hasTag(tagLabel) {
  const target = tagLabel.toLowerCase();
  return props.tags.some((tag) => tag.toLowerCase() === target);
}
</script>

<template>
  <div class="flex flex-col gap-5 flex-1">
    <div class="space-y-4">
      <div>
        <label
          :for="folderSelectId"
          class="block text-xs font-medium mb-1.5"
          style="color: var(--text-secondary);"
        >
          Folder
        </label>
        <FieldSelect
          :id="folderSelectId"
          :model-value="folderId"
          :options="folderOptions"
          aria-label="Note folder"
          @update:model-value="emit('update:folderId', $event)"
        />
      </div>

      <div>
        <label
          :for="categorySelectId"
          class="block text-xs font-medium mb-1.5"
          style="color: var(--text-secondary);"
        >
          Category
        </label>
        <FieldSelect
          :id="categorySelectId"
          :model-value="category"
          :options="categoryOptions"
          aria-label="Note category"
          @update:model-value="emit('update:category', $event)"
        />
      </div>

      <div>
        <div class="flex items-center justify-between mb-1.5">
          <label
            :for="tagInputId"
            class="text-xs font-medium"
            style="color: var(--text-secondary);"
          >
            Tags
          </label>
          <span class="text-xs tabular-nums" style="color: var(--text-tertiary);">
            {{ tags.length }}/{{ NOTE_MAX_TAGS }}
          </span>
        </div>

        <div class="flex items-center gap-1.5">
          <input
            :id="tagInputId"
            :value="tagDraftInput"
            type="text"
            :maxlength="NOTE_TAG_MAX_LENGTH"
            :disabled="tags.length >= NOTE_MAX_TAGS"
            placeholder="Add tag"
            autocomplete="off"
            class="field-input flex-1 min-w-0 min-h-[44px] lg:min-h-[36px] px-2.5 text-sm border disabled:opacity-60"
            style="border-radius: var(--radius-control);"
            @keydown="emit('tag-keydown', $event)"
            @input="
              emit('update:tagDraftInput', $event.target.value);
              emit('clear-tag-error');
            "
          />

          <button
            type="button"
            class="btn-tactile surface-control min-w-[44px] min-h-[44px] lg:min-w-[36px] lg:min-h-[36px] px-2.5 text-xs font-medium flex items-center justify-center gap-1 shrink-0 disabled:opacity-50"
            style="border-radius: var(--radius-control);"
            :disabled="!tagDraftInput.trim() || tags.length >= NOTE_MAX_TAGS"
            aria-label="Add tag"
            @click="emit('add-tag')"
          >
            <Plus :size="14" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>

        <p v-if="tagError" role="alert" class="text-xs font-medium mt-1.5 mb-0" style="color: var(--danger);">
          {{ tagError }}
        </p>

        <div v-if="tags.length > 0" class="flex flex-wrap items-center gap-1.5 mt-2.5">
          <span
            v-for="tag in tags"
            :key="tag"
            class="inline-flex items-center gap-0.5 pl-2.5 pr-0.5 py-0.5 text-xs font-medium max-w-full"
            style="border-radius: var(--radius-control);"
            :style="getTagStyle(tag)"
          >
            <span class="truncate max-w-[180px]">#{{ tag }}</span>
            <button
              type="button"
              class="btn-tactile min-w-[44px] min-h-[44px] lg:min-w-[24px] lg:min-h-[24px] -my-2 -mr-0.5 lg:my-0 lg:mr-0 flex items-center justify-center opacity-80 hover:opacity-100"
              style="border-radius: var(--radius-control); color: inherit;"
              :aria-label="'Remove tag ' + tag"
              @click="emit('remove-tag', tag)"
            >
              <X :size="12" aria-hidden="true" />
            </button>
          </span>
        </div>

        <div class="mt-3">
          <p class="text-[11px] font-medium m-0 mb-1.5" style="color: var(--text-tertiary);">
            Quick add
          </p>
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              v-for="preset in PRESET_TAGS"
              :key="preset.label"
              type="button"
              class="btn-tactile min-h-[44px] lg:min-h-[28px] px-2.5 lg:px-2 text-xs font-medium inline-flex items-center gap-1 disabled:opacity-45"
              style="border-radius: var(--radius-control);"
              :style="
                hasTag(preset.label)
                  ? { ...getTagStyle(preset.label), boxShadow: 'inset 0 0 0 1px currentColor' }
                  : getTagStyle(preset.label)
              "
              :disabled="!hasTag(preset.label) && tags.length >= NOTE_MAX_TAGS"
              :aria-pressed="hasTag(preset.label)"
              @click="emit('toggle-preset-tag', preset.label)"
            >
              <Check v-if="hasTag(preset.label)" :size="12" aria-hidden="true" />
              <span>{{ preset.label }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="pt-4 border-t space-y-3" style="border-color: var(--border-subtle);">
      <div class="flex items-center justify-between gap-3 min-h-[44px] lg:min-h-[34px]">
        <label :for="pinSwitchId" class="text-sm font-medium" style="color: var(--text-primary);">
          Pin note
        </label>

        <button
          :id="pinSwitchId"
          type="button"
          role="switch"
          class="relative inline-flex items-center w-10 h-6 rounded-full border transition-colors duration-150 shrink-0 disabled:opacity-45"
          :style="{
            backgroundColor: pinned ? 'var(--accent)' : 'var(--surface-inset)',
            borderColor: pinned ? 'var(--accent)' : 'var(--border-strong)',
          }"
          :disabled="isArchivedNote"
          :aria-checked="pinned"
          :title="isArchivedNote ? 'Archived notes cannot be pinned' : undefined"
          @click="emit('update:pinned', !pinned)"
        >
          <span
            class="w-4 h-4 rounded-full transition-transform duration-150"
            :class="pinned ? 'translate-x-[19px]' : 'translate-x-[3px]'"
            :style="{ backgroundColor: pinned ? 'var(--accent-on)' : 'var(--text-tertiary)' }"
            aria-hidden="true"
          />
        </button>
      </div>

      <div class="space-y-1">
        <div class="flex items-center justify-between gap-3 min-h-[44px] lg:min-h-[34px]">
          <label :for="autoSaveSwitchId" class="text-sm font-medium" style="color: var(--text-primary);">
            Auto-save
          </label>

          <button
            :id="autoSaveSwitchId"
            type="button"
            role="switch"
            class="relative inline-flex items-center w-10 h-6 rounded-full border transition-colors duration-150 shrink-0"
            :style="{
              backgroundColor: autoSaveEnabled ? 'var(--accent)' : 'var(--surface-inset)',
              borderColor: autoSaveEnabled ? 'var(--accent)' : 'var(--border-strong)',
            }"
            :aria-checked="autoSaveEnabled"
            @click="emit('update:autoSaveEnabled', !autoSaveEnabled)"
          >
            <span
              class="w-4 h-4 rounded-full transition-transform duration-150"
              :class="autoSaveEnabled ? 'translate-x-[19px]' : 'translate-x-[3px]'"
              :style="{
                backgroundColor: autoSaveEnabled ? 'var(--accent-on)' : 'var(--text-tertiary)',
              }"
              aria-hidden="true"
            />
          </button>
        </div>
        <p class="text-xs m-0 leading-snug" style="color: var(--text-tertiary);">
          Saves automatically after typing stops
        </p>
      </div>
    </div>

    <div
      v-if="createdAt || updatedAt"
      class="pt-4 mt-auto border-t space-y-1.5 text-xs"
      style="border-color: var(--border-subtle); color: var(--text-tertiary);"
    >
      <div v-if="updatedAt" class="flex items-center justify-between gap-2">
        <span>Updated</span>
        <span class="tabular-nums">{{ formatTimestamp(updatedAt) }}</span>
      </div>
      <div v-if="createdAt" class="flex items-center justify-between gap-2">
        <span>Created</span>
        <span class="tabular-nums">{{ formatTimestamp(createdAt) }}</span>
      </div>
    </div>
  </div>
</template>
