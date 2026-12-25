<script setup>
import { useId } from 'vue';
import { AlertTriangle } from 'lucide-vue-next';
import BaseModal from './BaseModal.vue';

const props = defineProps({
  isOpen: {
    type: Boolean,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  message: {
    type: String,
    required: true,
  },
  options: {
    type: Array,
    default: () => [],
  },
  selectedOption: {
    type: String,
    default: '',
  },
  confirmLabel: {
    type: String,
    default: 'Confirm',
  },
  cancelLabel: {
    type: String,
    default: 'Cancel',
  },
  variant: {
    type: String,
    default: 'danger',
  },
  isSubmitting: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['confirm', 'cancel', 'update:selectedOption']);
const messageId = useId();
const radioGroupName = useId();
</script>

<template>
  <BaseModal
    :is-open="isOpen"
    :title="title"
    size="sm"
    :can-close="!isSubmitting"
    close-label="Close confirmation dialog"
    :described-by-id="messageId"
    @close="emit('cancel')"
  >
    <template #icon>
      <AlertTriangle
        v-if="variant === 'danger'"
        :size="16"
        class="shrink-0"
        style="color: var(--danger);"
        aria-hidden="true"
      />
    </template>

    <p :id="messageId" class="text-sm leading-relaxed m-0" style="color: var(--text-secondary);">
      {{ message }}
    </p>

    <div v-if="options.length > 0" role="radiogroup" :aria-labelledby="messageId" class="mt-3.5 space-y-2">
      <label
        v-for="option in options"
        :key="option.value"
        class="btn-tactile flex items-start gap-2.5 p-2.5 border text-left transition-colors duration-150"
        :class="isSubmitting ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'"
        :style="{
          borderRadius: 'var(--radius-control)',
          backgroundColor:
            selectedOption === option.value ? 'var(--surface-elevated)' : 'var(--surface-inset)',
          borderColor:
            selectedOption === option.value ? 'var(--border-focus)' : 'var(--border-subtle)',
        }"
      >
        <input
          type="radio"
          :name="radioGroupName"
          :value="option.value"
          :checked="selectedOption === option.value"
          :disabled="isSubmitting"
          class="mt-0.5 shrink-0"
          style="accent-color: var(--accent);"
          @change="emit('update:selectedOption', option.value)"
        />
        <span class="min-w-0">
          <span
            class="block text-sm font-medium leading-snug"
            :style="{ color: option.danger ? 'var(--danger)' : 'var(--text-primary)' }"
          >
            {{ option.label }}
          </span>
          <span
            v-if="option.description"
            class="block text-xs leading-snug mt-0.5"
            style="color: var(--text-tertiary);"
          >
            {{ option.description }}
          </span>
        </span>
      </label>
    </div>

    <template #footer>
      <button
        data-initial-focus
        type="button"
        class="btn-tactile ghost-control min-h-[44px] lg:min-h-[34px] px-3.5 text-sm font-medium"
        style="border-radius: var(--radius-control);"
        :disabled="isSubmitting"
        @click="emit('cancel')"
      >
        {{ cancelLabel }}
      </button>

      <button
        type="button"
        class="btn-tactile min-h-[44px] lg:min-h-[34px] px-3.5 text-sm font-medium disabled:opacity-60"
        :style="{
          backgroundColor: props.variant === 'danger' ? 'var(--danger-solid)' : 'var(--accent)',
          color: props.variant === 'danger' ? '#ffffff' : 'var(--accent-on)',
          borderRadius: 'var(--radius-control)',
        }"
        :disabled="isSubmitting"
        @click="emit('confirm')"
      >
        {{ isSubmitting ? 'Working...' : confirmLabel }}
      </button>
    </template>
  </BaseModal>
</template>
