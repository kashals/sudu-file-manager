import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { createDelayedLoading, DEFAULT_LOADING_DELAY_MS } from './useDelayedLoading.js';

describe('createDelayedLoading', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps showLoading false for loads that resolve before the threshold', () => {
    const isLoading = ref(false);
    const delayed = createDelayedLoading(isLoading);

    expect(delayed.showLoading.value).toBe(false);

    isLoading.value = true;
    vi.advanceTimersByTime(DEFAULT_LOADING_DELAY_MS - 10);
    expect(delayed.showLoading.value).toBe(false);

    isLoading.value = false;
    vi.advanceTimersByTime(DEFAULT_LOADING_DELAY_MS);
    expect(delayed.showLoading.value).toBe(false);

    delayed.stop();
  });

  it('shows loading at the delay threshold and hides immediately when done', () => {
    const isLoading = ref(false);
    const delayed = createDelayedLoading(isLoading, 180);

    isLoading.value = true;
    vi.advanceTimersByTime(179);
    expect(delayed.showLoading.value).toBe(false);

    vi.advanceTimersByTime(1);
    expect(delayed.showLoading.value).toBe(true);

    isLoading.value = false;
    expect(delayed.showLoading.value).toBe(false);

    delayed.stop();
  });

  it('schedules immediately when initialized with true and cancels cleanly on stop', () => {
    const isLoading = ref(true);
    const delayed = createDelayedLoading(isLoading, 150);

    expect(delayed.showLoading.value).toBe(false);
    vi.advanceTimersByTime(100);
    delayed.stop();

    vi.advanceTimersByTime(100);
    expect(delayed.showLoading.value).toBe(false);
  });
});
