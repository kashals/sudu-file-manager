import { describe, expect, it } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
import { buildPageTokens, usePagination } from './usePagination.js';

describe('buildPageTokens', () => {
  it('handles empty, short, and ellipsis page ranges cleanly', () => {
    expect(buildPageTokens(1, 0)).toEqual([]);
    expect(buildPageTokens(1, 1)).toEqual([]);
    expect(buildPageTokens(2, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(buildPageTokens(1, 10)).toEqual([1, 2, 3, 'ellipsis', 10]);
    expect(buildPageTokens(2, 10)).toEqual([1, 2, 3, 'ellipsis', 10]);
    expect(buildPageTokens(3, 10)).toEqual([1, 2, 3, 4, 'ellipsis', 10]);
    expect(buildPageTokens(5, 10)).toEqual([1, 'ellipsis', 4, 5, 6, 'ellipsis', 10]);
    expect(buildPageTokens(8, 10)).toEqual([1, 'ellipsis', 7, 8, 9, 10]);
    expect(buildPageTokens(10, 10)).toEqual([1, 'ellipsis', 8, 9, 10]);
  });
});

describe('usePagination', () => {
  it('slices items per page, navigates cleanly, and clamps page when items shrink', async () => {
    const items = ref(Array.from({ length: 26 }, (_, idx) => `note-${idx + 1}`));
    let pagination;
    const scope = effectScope();
    scope.run(() => {
      pagination = usePagination(items, { pageSize: 12 });
    });

    expect(pagination.totalItems.value).toBe(26);
    expect(pagination.totalPages.value).toBe(3);
    expect(pagination.rangeStart.value).toBe(1);
    expect(pagination.rangeEnd.value).toBe(12);
    expect(pagination.paginatedItems.value).toEqual(items.value.slice(0, 12));

    pagination.goToPage(3);
    expect(pagination.currentPage.value).toBe(3);
    expect(pagination.rangeStart.value).toBe(25);
    expect(pagination.rangeEnd.value).toBe(26);
    expect(pagination.paginatedItems.value).toEqual(['note-25', 'note-26']);

    pagination.prevPage();
    expect(pagination.currentPage.value).toBe(2);
    pagination.nextPage();
    expect(pagination.currentPage.value).toBe(3);

    items.value = items.value.slice(0, 10);
    await nextTick();
    expect(pagination.totalPages.value).toBe(1);
    expect(pagination.currentPage.value).toBe(1);
    expect(pagination.paginatedItems.value).toEqual(items.value);

    items.value = [];
    await nextTick();
    expect(pagination.rangeStart.value).toBe(0);
    expect(pagination.rangeEnd.value).toBe(0);

    scope.stop();
  });
});
