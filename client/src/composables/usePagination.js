import { computed, ref, toValue, watch } from 'vue';
import { NOTES_PER_PAGE } from '../constants/notes.js';

export function buildPageTokens(currentPage, totalPages) {
  if (!Number.isInteger(totalPages) || totalPages <= 1) {
    return [];
  }
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  if (currentPage <= 2) {
    return [1, 2, 3, 'ellipsis', totalPages];
  }
  if (currentPage >= totalPages - 1) {
    return [1, 'ellipsis', totalPages - 2, totalPages - 1, totalPages];
  }

  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPages - 1, currentPage + 1);
  const tokens = [1];
  if (windowStart > 2) {
    tokens.push('ellipsis');
  }
  for (let page = windowStart; page <= windowEnd; page += 1) {
    tokens.push(page);
  }
  if (windowEnd < totalPages - 1) {
    tokens.push('ellipsis');
  }
  tokens.push(totalPages);
  return tokens;
}

export function usePagination(itemsSource, { pageSize = NOTES_PER_PAGE } = {}) {
  const safePageSize = Number.isInteger(pageSize) && pageSize > 0 ? pageSize : NOTES_PER_PAGE;
  const currentPage = ref(1);

  const itemsList = computed(() => {
    const raw = toValue(itemsSource);
    return Array.isArray(raw) ? raw : [];
  });

  const totalItems = computed(() => itemsList.value.length);
  const totalPages = computed(() => Math.max(1, Math.ceil(totalItems.value / safePageSize)));

  watch(totalPages, (nextTotal) => {
    if (currentPage.value > nextTotal) {
      currentPage.value = nextTotal;
    }
  });

  const paginatedItems = computed(() => {
    const startIndex = (currentPage.value - 1) * safePageSize;
    return itemsList.value.slice(startIndex, startIndex + safePageSize);
  });

  const rangeStart = computed(() => {
    if (totalItems.value === 0) {
      return 0;
    }
    return (currentPage.value - 1) * safePageSize + 1;
  });

  const rangeEnd = computed(() =>
    Math.min(totalItems.value, currentPage.value * safePageSize)
  );

  const pageTokens = computed(() => buildPageTokens(currentPage.value, totalPages.value));

  function goToPage(pageNumber) {
    const numeric = Number(pageNumber);
    if (!Number.isFinite(numeric)) {
      return;
    }
    const clamped = Math.min(totalPages.value, Math.max(1, Math.trunc(numeric)));
    currentPage.value = clamped;
  }

  function nextPage() {
    goToPage(currentPage.value + 1);
  }

  function prevPage() {
    goToPage(currentPage.value - 1);
  }

  function resetPage() {
    currentPage.value = 1;
  }

  return {
    currentPage,
    totalItems,
    totalPages,
    paginatedItems,
    rangeStart,
    rangeEnd,
    pageTokens,
    goToPage,
    nextPage,
    prevPage,
    resetPage,
  };
}
