<script setup>
import { computed, nextTick, ref, useId } from 'vue';
import { Check } from 'lucide-vue-next';
import { usePopoverDismiss } from '../../composables/usePopoverDismiss.js';
import ToolbarIconButton from '../ui/ToolbarIconButton.vue';

const ALIGN_CLASSES = {
  left: 'left-0',
  right: 'right-0',
  auto: 'left-0 md:left-auto md:right-0',
};

const props = defineProps({
  modelValue: {
    type: String,
    required: true,
  },
  options: {
    type: Array,
    required: true,
  },
  ariaLabel: {
    type: String,
    required: true,
  },
  panelTitle: {
    type: String,
    required: true,
  },
  defaultValue: {
    type: String,
    default: null,
  },
  align: {
    type: String,
    default: 'auto',
  },
});

const emit = defineEmits(['update:modelValue']);

const isOpen = ref(false);
const containerRef = ref(null);
const triggerRef = ref(null);
const panelId = useId();

const isHighlighted = computed(
  () => props.defaultValue !== null && props.modelValue !== props.defaultValue
);

const selectedLabel = computed(() => {
  const match = props.options.find((option) => option.value === props.modelValue);
  return match ? match.label : '';
});

const triggerLabel = computed(() =>
  selectedLabel.value ? `${props.ariaLabel}: ${selectedLabel.value}` : props.ariaLabel
);

const panelAlignClass = computed(() => ALIGN_CLASSES[props.align] || ALIGN_CLASSES.auto);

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
</script>

<template>
  <div ref="containerRef" class="relative">
    <ToolbarIconButton
      ref="triggerRef"
      :label="triggerLabel"
      :badge-count="isHighlighted ? 1 : 0"
      :expanded="isOpen"
      :controls="panelId"
      :haspopup="true"
      @click="isOpen = !isOpen"
    >
      <slot name="icon" />
    </ToolbarIconButton>

    <Transition name="popover-fade">
      <div
        v-if="isOpen"
        :id="panelId"
        role="region"
        :aria-label="ariaLabel"
        class="absolute mt-1.5 z-30 w-48 max-w-[calc(100vw-2rem)] p-2 space-y-0.5"
        :class="panelAlignClass"
        style="
          background-color: var(--surface-elevated);
          border-radius: var(--radius-card);
          box-shadow: var(--shadow-modal);
          color: var(--text-primary);
        "
      >
        <p
          class="h-7 flex items-center px-2.5 mb-0.5 text-xs font-medium m-0"
          style="color: var(--text-tertiary);"
        >
          {{ panelTitle }}
        </p>

        <button
          v-for="option in options"
          :key="option.value"
          type="button"
          class="btn-tactile nav-row w-full min-h-[44px] lg:min-h-[34px] px-2.5 flex items-center justify-between text-sm text-left"
          style="border-radius: var(--radius-control);"
          :class="{ 'popover-option-active': modelValue === option.value }"
          :aria-pressed="modelValue === option.value"
          @click="selectOption(option.value, $event)"
        >
          <span class="truncate">{{ option.label }}</span>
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
