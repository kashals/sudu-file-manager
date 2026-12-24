<script setup>
import { computed, ref, useId, watch } from 'vue';
import { Check, Folder } from 'lucide-vue-next';
import {
  DEFAULT_FOLDER_COLOR,
  FOLDER_COLOR_OPTIONS,
  FOLDER_NAME_MAX_LENGTH,
} from '../../constants/folders.js';
import { validateFolderInput } from '../../composables/useFolders.js';
import BaseModal from '../ui/BaseModal.vue';

const props = defineProps({
  isOpen: {
    type: Boolean,
    required: true,
  },
  folder: {
    type: Object,
    default: null,
  },
  isSubmitting: {
    type: Boolean,
    default: false,
  },
  serverError: {
    type: String,
    default: null,
  },
});

const emit = defineEmits(['submit', 'close', 'clear-error']);

const formId = useId();
const errorId = useId();
const nameInputRef = ref(null);
const swatchRefs = ref([]);
const name = ref('');
const selectedColor = ref(DEFAULT_FOLDER_COLOR);
const validationError = ref(null);

const isEditMode = computed(() => Boolean(props.folder));
const trimmedLength = computed(() => name.value.trim().length);
const displayError = computed(() => validationError.value || props.serverError);

function handleClose() {
  if (!props.isSubmitting) {
    emit('close');
  }
}

watch(
  [() => props.isOpen, () => props.folder],
  ([open]) => {
    if (open) {
      name.value = props.folder?.name || '';
      selectedColor.value = (props.folder?.color || DEFAULT_FOLDER_COLOR).trim().toLowerCase();
      validationError.value = null;
    }
  },
  { immediate: true }
);

function clearErrors() {
  validationError.value = null;
  if (props.serverError) {
    emit('clear-error');
  }
}

function selectColor(value) {
  selectedColor.value = value;
  clearErrors();
}

function handleSwatchKeydown(index, event) {
  const total = FOLDER_COLOR_OPTIONS.length;
  let nextIndex = -1;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    nextIndex = (index + 1) % total;
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    nextIndex = (index - 1 + total) % total;
  } else if (event.key === 'Home') {
    nextIndex = 0;
  } else if (event.key === 'End') {
    nextIndex = total - 1;
  }
  if (nextIndex === -1) {
    return;
  }
  event.preventDefault();
  selectColor(FOLDER_COLOR_OPTIONS[nextIndex].value);
  swatchRefs.value[nextIndex]?.focus?.();
}

function getSwatchCheckColor(hexValue) {
  return hexValue === '#6366f1' ? '#ffffff' : '#0b0c0e';
}

function handleSubmit() {
  if (props.isSubmitting) {
    return;
  }
  const result = validateFolderInput(name.value, selectedColor.value);
  if (!result.valid) {
    validationError.value = result.error;
    nameInputRef.value?.focus();
    return;
  }
  validationError.value = null;
  emit('submit', { name: result.name, color: result.color });
}
</script>

<template>
  <BaseModal
    :is-open="isOpen"
    :title="isEditMode ? 'Edit folder' : 'New folder'"
    size="md"
    :can-close="!isSubmitting"
    close-label="Close folder dialog"
    @close="handleClose"
  >
    <template #icon>
      <Folder :size="16" class="shrink-0" :style="{ color: selectedColor }" aria-hidden="true" />
    </template>

    <form :id="formId" class="space-y-4" @submit.prevent="handleSubmit">
      <div>
        <div class="flex items-center justify-between mb-1.5">
          <label for="folder-name-input" class="text-sm font-medium" style="color: var(--text-primary);">
            Name
          </label>
          <span
            class="text-xs tabular-nums"
            :style="{ color: trimmedLength >= 36 ? 'var(--warning)' : 'var(--text-tertiary)' }"
          >
            {{ trimmedLength }}/{{ FOLDER_NAME_MAX_LENGTH }}
          </span>
        </div>

        <input
          id="folder-name-input"
          ref="nameInputRef"
          v-model="name"
          data-initial-focus
          type="text"
          :maxlength="FOLDER_NAME_MAX_LENGTH"
          :aria-invalid="Boolean(displayError)"
          :aria-describedby="displayError ? errorId : undefined"
          placeholder="Folder name"
          autocomplete="off"
          class="field-input w-full min-h-[44px] lg:min-h-[38px] px-3 text-sm border"
          style="border-radius: var(--radius-control);"
          @input="clearErrors"
        />
      </div>

      <div>
        <p class="text-sm font-medium m-0 mb-2" style="color: var(--text-primary);">
          Color
        </p>

        <div role="radiogroup" aria-label="Folder color" class="flex flex-wrap items-center gap-1.5">
          <button
            v-for="(option, index) in FOLDER_COLOR_OPTIONS"
            :key="option.value"
            :ref="(el) => { swatchRefs[index] = el; }"
            type="button"
            role="radio"
            class="btn-tactile min-w-[44px] min-h-[44px] lg:min-w-[36px] lg:min-h-[36px] flex items-center justify-center"
            style="border-radius: var(--radius-control);"
            :tabindex="selectedColor === option.value ? 0 : -1"
            :aria-checked="selectedColor === option.value"
            :aria-label="option.label"
            :title="option.label"
            @click="selectColor(option.value)"
            @keydown="handleSwatchKeydown(index, $event)"
          >
            <span
              class="w-6 h-6 rounded-full flex items-center justify-center"
              :style="{
                backgroundColor: option.value,
                boxShadow:
                  selectedColor === option.value
                    ? '0 0 0 2px var(--surface), 0 0 0 4px var(--border-focus)'
                    : 'none',
              }"
            >
              <Check
                v-if="selectedColor === option.value"
                :size="13"
                :stroke-width="2.5"
                :style="{ color: getSwatchCheckColor(option.value) }"
                aria-hidden="true"
              />
            </span>
          </button>
        </div>
      </div>

      <p
        v-if="displayError"
        :id="errorId"
        role="alert"
        class="text-xs font-medium m-0"
        style="color: var(--danger);"
      >
        {{ displayError }}
      </p>
    </form>

    <template #footer>
      <button
        type="button"
        class="btn-tactile ghost-control min-h-[44px] lg:min-h-[34px] px-3.5 text-sm font-medium"
        style="border-radius: var(--radius-control);"
        :disabled="isSubmitting"
        @click="handleClose"
      >
        Cancel
      </button>

      <button
        type="submit"
        :form="formId"
        class="btn-tactile min-h-[44px] lg:min-h-[34px] px-3.5 text-sm font-medium disabled:opacity-60"
        style="
          background-color: var(--accent);
          color: var(--accent-on);
          border-radius: var(--radius-control);
        "
        :disabled="isSubmitting"
      >
        {{ isSubmitting ? 'Saving...' : isEditMode ? 'Save' : 'Create' }}
      </button>
    </template>
  </BaseModal>
</template>
