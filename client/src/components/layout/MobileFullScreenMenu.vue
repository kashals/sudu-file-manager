<script setup>
defineProps({
  isOpen: {
    type: Boolean,
    required: true,
  },
  topOffset: {
    type: String,
    default: '60px',
  },
  zIndexClass: {
    type: String,
    default: 'z-40',
  },
  panelId: {
    type: String,
    default: undefined,
  },
  ariaLabel: {
    type: String,
    required: true,
  },
  teleport: {
    type: Boolean,
    default: true,
  },
});
</script>

<template>
  <Teleport to="body" :disabled="!teleport">
    <Transition name="mobile-menu">
      <div
        v-if="isOpen"
        :id="panelId"
        class="lg:hidden fixed inset-x-0 bottom-0 flex flex-col"
        :class="zIndexClass"
        :style="{
          top: topOffset,
          backgroundColor: 'var(--canvas)',
          color: 'var(--text-primary)',
        }"
        role="region"
        :aria-label="ariaLabel"
      >
        <div class="flex-1 overflow-y-auto px-5 py-6 flex flex-col gap-6">
          <slot />
        </div>

        <div v-if="$slots.footer" class="shrink-0 px-4 pb-4 pt-2 flex items-center justify-end gap-1">
          <slot name="footer" />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
