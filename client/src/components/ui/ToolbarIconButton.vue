<script setup>
import { ref } from 'vue';

defineProps({
  label: {
    type: String,
    required: true,
  },
  badgeCount: {
    type: Number,
    default: 0,
  },
  expanded: {
    type: Boolean,
    default: false,
  },
  controls: {
    type: String,
    default: undefined,
  },
  haspopup: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['click']);

const buttonRef = ref(null);

function focus() {
  buttonRef.value?.focus?.();
}

defineExpose({ focus });
</script>

<template>
  <button
    ref="buttonRef"
    type="button"
    class="btn-tactile ghost-control w-[44px] h-[44px] lg:w-[34px] lg:h-[34px] shrink-0 relative flex items-center justify-center"
    style="border-radius: var(--radius-control);"
    :style="{ color: badgeCount > 0 ? 'var(--text-primary)' : undefined }"
    :aria-expanded="haspopup ? expanded : undefined"
    :aria-controls="controls"
    :aria-haspopup="haspopup ? 'true' : undefined"
    :aria-label="label"
    :title="label"
    @click="emit('click', $event)"
  >
    <slot />
    <span
      v-if="badgeCount > 0"
      class="absolute top-1 right-1 lg:top-0.5 lg:right-0.5 min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-semibold leading-none tabular-nums flex items-center justify-center pointer-events-none"
      style="background-color: var(--accent); color: var(--accent-on);"
      aria-hidden="true"
    >
      {{ badgeCount }}
    </span>
  </button>
</template>
