<script setup>
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';

defineProps({
  currentPage: {
    type: Number,
    required: true,
  },
  totalPages: {
    type: Number,
    required: true,
  },
  totalItems: {
    type: Number,
    required: true,
  },
  rangeStart: {
    type: Number,
    required: true,
  },
  rangeEnd: {
    type: Number,
    required: true,
  },
  pageTokens: {
    type: Array,
    required: true,
  },
});

const emit = defineEmits(['update:page']);
</script>

<template>
  <nav
    v-if="totalPages > 1"
    aria-label="Notes pagination"
    class="pt-4 mt-2 border-t flex flex-wrap items-center justify-between gap-3"
    style="border-color: var(--border-subtle);"
  >
    <p class="hidden sm:block text-xs tabular-nums m-0" style="color: var(--text-tertiary);">
      Showing {{ rangeStart }}-{{ rangeEnd }} of {{ totalItems }}
    </p>

    <div class="flex items-center justify-center sm:justify-end gap-1 flex-1 sm:flex-initial">
      <button
        type="button"
        class="btn-tactile ghost-control min-w-[40px] min-h-[40px] lg:min-w-[32px] lg:min-h-[32px] flex items-center justify-center disabled:opacity-35"
        style="border-radius: var(--radius-control);"
        :disabled="currentPage <= 1"
        aria-label="Previous page"
        @click="emit('update:page', currentPage - 1)"
      >
        <ChevronLeft :size="16" aria-hidden="true" />
      </button>

      <template v-for="(token, index) in pageTokens" :key="token === 'ellipsis' ? 'ellipsis-' + index : token">
        <span
          v-if="token === 'ellipsis'"
          class="min-w-[24px] text-center text-xs select-none"
          style="color: var(--text-muted);"
          aria-hidden="true"
        >
          ...
        </span>

        <button
          v-else
          type="button"
          class="btn-tactile min-w-[40px] min-h-[40px] lg:min-w-[32px] lg:min-h-[32px] px-2 text-xs font-medium tabular-nums flex items-center justify-center"
          :class="token === currentPage ? '' : 'ghost-control'"
          :style="
            token === currentPage
              ? {
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
                borderRadius: 'var(--radius-control)',
              }
              : { borderRadius: 'var(--radius-control)' }
          "
          :aria-current="token === currentPage ? 'page' : undefined"
          :aria-label="'Page ' + token"
          @click="emit('update:page', token)"
        >
          {{ token }}
        </button>
      </template>

      <button
        type="button"
        class="btn-tactile ghost-control min-w-[40px] min-h-[40px] lg:min-w-[32px] lg:min-h-[32px] flex items-center justify-center disabled:opacity-35"
        style="border-radius: var(--radius-control);"
        :disabled="currentPage >= totalPages"
        aria-label="Next page"
        @click="emit('update:page', currentPage + 1)"
      >
        <ChevronRight :size="16" aria-hidden="true" />
      </button>
    </div>
  </nav>
</template>
