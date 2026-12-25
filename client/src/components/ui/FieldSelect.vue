<script setup>
import { computed, nextTick, ref, useId, watch } from 'vue';
import { Check, ChevronDown } from 'lucide-vue-next';
import { usePopoverDismiss } from '../../composables/usePopoverDismiss.js';

const props = defineProps({
  id: {
    type: String,
    default: undefined,
  },
  modelValue: {
    type: String,
    default: '',
  },
  options: {
    type: Array,
    required: true,
  },
  ariaLabel: {
    type: String,
    required: true,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['update:modelValue']);

const isOpen = ref(false);
const containerRef = ref(null);
const triggerRef = ref(null);
const listboxRef = ref(null);
const panelId = useId();

const selectedOption = computed(
  () => props.options.find((option) => option.value === props.modelValue) || props.options[0] || null
);

watch(
  () => props.disabled,
  (isDisabled) => {
    if (isDisabled) {
      isOpen.value = false;
    }
  }
);

usePopoverDismiss({
  isOpen,
  containerRef,
  triggerRef,
  onClose: () => {
    isOpen.value = false;
  },
});

function selectOption(value, event) {
  emit('update:modelValue', value);
  isOpen.value = false;
  if (event?.detail === 0) {
    nextTick(() => {
      triggerRef.value?.focus?.();
    });
  }
}

function getOptionButtons() {
  if (!listboxRef.value) {
    return [];
  }
  return Array.from(listboxRef.value.querySelectorAll('[role="option"]'));
}

function focusOptionAt(index) {
  const buttons = getOptionButtons();
  if (buttons.length === 0) {
    return;
  }
  const bounded = ((index % buttons.length) + buttons.length) % buttons.length;
  buttons[bounded]?.focus?.();
}

function getSelectedOptionIndex() {
  const index = props.options.findIndex((option) => option.value === props.modelValue);
  return index >= 0 ? index : 0;
}

function handleTriggerKeydown(event) {
  if (props.disabled || props.options.length === 0) {
    return;
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
    return;
  }
  event.preventDefault();
  const targetIndex =
    event.key === 'ArrowDown' ? getSelectedOptionIndex() : props.options.length - 1;
  if (!isOpen.value) {
    isOpen.value = true;
  }
  nextTick(() => {
    focusOptionAt(targetIndex);
  });
}

function handleListboxKeydown(event) {
  const buttons = getOptionButtons();
  if (buttons.length === 0) {
    return;
  }
  const currentIndex = buttons.indexOf(globalThis.document?.activeElement);
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    focusOptionAt(currentIndex >= 0 ? currentIndex + 1 : 0);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    focusOptionAt(currentIndex >= 0 ? currentIndex - 1 : buttons.length - 1);
  } else if (event.key === 'Home') {
    event.preventDefault();
    focusOptionAt(0);
  } else if (event.key === 'End') {
    event.preventDefault();
    focusOptionAt(buttons.length - 1);
  } else if (event.key === 'Tab') {
    isOpen.value = false;
  }
}
</script>

<template>
  <div ref="containerRef" class="relative">
    <button
      :id="id"
      ref="triggerRef"
      type="button"
      class="btn-tactile field-input w-full min-h-[44px] lg:min-h-[38px] px-3 text-sm border flex items-center justify-between gap-2 text-left disabled:opacity-60"
      style="border-radius: var(--radius-control);"
      :disabled="disabled"
      :aria-expanded="isOpen"
      :aria-controls="panelId"
      aria-haspopup="listbox"
      :aria-label="`${ariaLabel}: ${selectedOption?.label || ''}`"
      @click="isOpen = !isOpen"
      @keydown="handleTriggerKeydown"
    >
      <span class="flex items-center gap-2 min-w-0">
        <span
          v-if="selectedOption?.color"
          class="w-2.5 h-2.5 rounded-full shrink-0"
          :style="{ backgroundColor: selectedOption.color }"
          aria-hidden="true"
        />
        <span class="truncate">{{ selectedOption?.label || '' }}</span>
      </span>

      <ChevronDown
        :size="15"
        class="shrink-0"
        style="color: var(--text-tertiary);"
        aria-hidden="true"
      />
    </button>

    <Transition name="popover-fade">
      <div
        v-if="isOpen"
        :id="panelId"
        ref="listboxRef"
        role="listbox"
        :aria-label="ariaLabel"
        class="absolute left-0 right-0 mt-1.5 z-40 max-h-52 overflow-y-auto p-1.5 space-y-0.5"
        style="
          background-color: var(--surface-elevated);
          border-radius: var(--radius-card);
          box-shadow: var(--shadow-modal);
          color: var(--text-primary);
        "
        @keydown="handleListboxKeydown"
      >
        <button
          v-for="option in options"
          :key="option.value"
          type="button"
          role="option"
          class="btn-tactile nav-row w-full min-h-[44px] lg:min-h-[34px] px-2.5 flex items-center justify-between gap-2 text-sm text-left"
          style="border-radius: var(--radius-control);"
          :class="{ 'popover-option-active': modelValue === option.value }"
          :aria-selected="modelValue === option.value"
          @click="selectOption(option.value, $event)"
        >
          <span class="flex items-center gap-2 min-w-0">
            <span
              v-if="option.color"
              class="w-2.5 h-2.5 rounded-full shrink-0"
              :style="{ backgroundColor: option.color }"
              aria-hidden="true"
            />
            <span class="truncate">{{ option.label }}</span>
          </span>

          <Check
            v-if="modelValue === option.value"
            :size="14"
            class="shrink-0"
            style="color: var(--accent);"
            aria-hidden="true"
          />
        </button>
      </div>
    </Transition>
  </div>
</template>
