import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
import {
  describeActiveFilters,
  extractAvailableCategories,
  extractAvailableTags,
  filterNotesByClientCriteria,
  formatNoteDate,
  matchesDateRange,
  useNoteFilters,
} from './useNoteFilters.js';

describe('useNoteFilters pure helpers', () => {
  const anchorNow = new Date(2026, 11, 25, 14, 0, 0).getTime();

  it('evaluates today, 7-day, 30-day, and invalid dates accurately', () => {
    const todayMorning = new Date(2026, 11, 25, 8, 30, 0).toISOString();
    const yesterday = new Date(2026, 11, 24, 18, 0, 0).toISOString();
    const tenDaysAgo = new Date(2026, 11, 15, 12, 0, 0).toISOString();
    const fortyDaysAgo = new Date(2026, 10, 10, 12, 0, 0).toISOString();

    expect(matchesDateRange(todayMorning, 'today', anchorNow)).toBe(true);
    expect(matchesDateRange(yesterday, 'today', anchorNow)).toBe(false);
    expect(matchesDateRange(yesterday, 'week', anchorNow)).toBe(true);
    expect(matchesDateRange(tenDaysAgo, 'week', anchorNow)).toBe(false);
    expect(matchesDateRange(tenDaysAgo, 'month', anchorNow)).toBe(true);
    expect(matchesDateRange(fortyDaysAgo, 'month', anchorNow)).toBe(false);
    expect(matchesDateRange('not-a-date', 'week', anchorNow)).toBe(false);
    expect(matchesDateRange('not-a-date', 'all', anchorNow)).toBe(true);
  });

  it('filters notes using multi-category OR, multi-tag OR, and combined date criteria', () => {
    const recent = new Date(2026, 11, 25, 10, 0, 0).toISOString();
    const older = new Date(2026, 10, 1, 10, 0, 0).toISOString();
    const notes = [
      { id: '1', category: 'Personal', tags: ['Backend', 'API'], updatedAt: recent },
      { id: '2', category: 'Work', tags: ['UI'], updatedAt: recent },
      { id: '3', category: 'Work', tags: ['backend'], updatedAt: older },
      { id: '4', category: 'Study', tags: ['vue'], updatedAt: recent },
    ];

    expect(
      filterNotesByClientCriteria(notes, {
        categories: ['personal', 'work'],
        nowMs: anchorNow,
      }).map((note) => note.id)
    ).toEqual(['1', '2', '3']);

    expect(
      filterNotesByClientCriteria(notes, {
        tags: ['BACKEND', 'vue'],
        dateRange: 'today',
        nowMs: anchorNow,
      }).map((note) => note.id)
    ).toEqual(['1', '4']);

    expect(
      filterNotesByClientCriteria(notes, {
        categories: ['work'],
        tags: ['ui', 'backend'],
        dateRange: 'month',
        nowMs: anchorNow,
      }).map((note) => note.id)
    ).toEqual(['2']);
  });

  it('extracts deduplicated sorted tags and merges selected tags and categories', () => {
    const notes = [
      { category: 'Work', tags: ['api', 'Specs'] },
      { category: 'Research', tags: ['API', 'Vue'] },
      { category: 'personal', tags: [] },
    ];

    expect(extractAvailableTags(notes, ['pinned-tag', 'VUE'])).toEqual([
      'api',
      'pinned-tag',
      'Specs',
      'Vue',
    ]);
    expect(extractAvailableTags([], ['vue'])).toEqual(['vue']);
    expect(extractAvailableCategories(notes)).toEqual([
      'Personal',
      'Work',
      'Study',
      'Ideas',
      'Reference',
      'Research',
    ]);
    expect(extractAvailableCategories([], ['Custom', 'work'])).toEqual([
      'Personal',
      'Work',
      'Study',
      'Ideas',
      'Reference',
      'Custom',
    ]);
  });

  it('formats concise empty-state descriptions for single and combined filters', () => {
    expect(describeActiveFilters({ dateRange: 'today' })).toBe('No notes updated today.');
    expect(describeActiveFilters({ dateRange: 'week' })).toBe(
      'No notes updated in the past 7 days.'
    );
    expect(describeActiveFilters({ dateRange: 'month' })).toBe(
      'No notes updated in the past 30 days.'
    );
    expect(describeActiveFilters({ categories: ['Personal'] })).toBe('No notes in Personal.');
    expect(describeActiveFilters({ categories: ['Personal', 'Work'] })).toBe(
      'No notes in Personal, Work.'
    );
    expect(describeActiveFilters({ tags: ['api', 'vue'] })).toBe('No notes tagged #api, #vue.');
    expect(
      describeActiveFilters({
        categories: ['Personal', 'Work'],
        dateRange: 'month',
      })
    ).toBe('No notes match Personal, Work, past 30 days.');
  });

  it('formats timestamps concisely across minutes, hours, yesterday, and dates', () => {
    expect(formatNoteDate(new Date(anchorNow - 20000).toISOString(), anchorNow)).toBe('Just now');
    expect(formatNoteDate(new Date(anchorNow - 15 * 60000).toISOString(), anchorNow)).toBe(
      '15m ago'
    );
    expect(formatNoteDate(new Date(anchorNow - 3 * 3600000).toISOString(), anchorNow)).toBe(
      '3h ago'
    );
    expect(formatNoteDate(new Date(2026, 11, 24, 16, 0, 0).toISOString(), anchorNow)).toBe(
      'Yesterday'
    );
    expect(formatNoteDate(new Date(2026, 9, 5, 12, 0, 0).toISOString(), anchorNow)).toBe('Oct 5');
    expect(formatNoteDate(new Date(2025, 4, 12, 12, 0, 0).toISOString(), anchorNow)).toBe(
      'May 12, 2025'
    );
    expect(formatNoteDate('', anchorNow)).toBe('');
  });
});

describe('useNoteFilters composable reactivity', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces search, cancels pending search on clearSearch, reports queryChanged, and persists view mode', async () => {
    const storeMap = new Map([['sudu_view_mode', 'list']]);
    const storage = {
      getItem: (key) => (storeMap.has(key) ? storeMap.get(key) : null),
      setItem: (key, val) => storeMap.set(key, String(val)),
    };
    const onQueryChange = vi.fn();
    const notesRef = ref([]);
    const scope = effectScope();

    const state = scope.run(() => useNoteFilters(notesRef, { onQueryChange, storage }));
    expect(state.viewMode.value).toBe('list');

    state.setViewMode('grid');
    expect(state.viewMode.value).toBe('grid');
    expect(storeMap.get('sudu_view_mode')).toBe('grid');

    state.searchQuery.value = 'roadmap';
    await nextTick();
    vi.advanceTimersByTime(200);
    expect(state.debouncedQuery.value).toBe('');
    expect(onQueryChange).not.toHaveBeenCalled();

    state.clearSearch();
    await nextTick();
    vi.advanceTimersByTime(300);
    expect(state.searchQuery.value).toBe('');
    expect(state.debouncedQuery.value).toBe('');
    expect(onQueryChange).not.toHaveBeenCalled();

    state.searchQuery.value = '  budget ';
    await nextTick();
    vi.advanceTimersByTime(250);
    await nextTick();
    expect(state.debouncedQuery.value).toBe('budget');
    expect(onQueryChange).toHaveBeenLastCalledWith({ queryChanged: true });

    state.sortBy.value = 'title_asc';
    await nextTick();
    expect(onQueryChange).toHaveBeenLastCalledWith({ queryChanged: false });

    scope.stop();
  });
});
