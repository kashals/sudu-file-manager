<script setup>
import { useId } from 'vue';
import { AlertTriangle } from 'lucide-vue-next';
import BaseModal from './BaseModal.vue';

defineProps({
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

const emit = defineEmits(['confirm', 'cancel']);
const messageId = useId();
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
          backgroundColor: variant === 'danger' ? 'var(--danger-solid)' : 'var(--accent)',
          color: variant === 'danger' ? '#ffffff' : 'var(--accent-on)',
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
