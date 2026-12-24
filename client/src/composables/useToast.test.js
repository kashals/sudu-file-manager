import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearToasts, dismissToast, runToastAction, showToast, useToast } from './useToast.js';

describe('useToast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    clearToasts();
  });

  afterEach(() => {
    clearToasts();
    vi.useRealTimers();
  });

  it('adds a toast with default info variant and auto-dismisses', () => {
    const { toasts } = useToast();
    showToast('Saved note');

    expect(toasts.value).toHaveLength(1);
    expect(toasts.value[0].variant).toBe('info');
    expect(toasts.value[0].message).toBe('Saved note');

    vi.advanceTimersByTime(3200);
    expect(toasts.value).toHaveLength(0);
  });

  it('caps visible queue at 3 by dropping oldest toast', () => {
    const { toasts } = useToast();
    const id1 = showToast('First');
    showToast('Second');
    showToast('Third');
    showToast('Fourth');

    expect(toasts.value).toHaveLength(3);
    expect(toasts.value.map((t) => t.message)).toEqual(['Second', 'Third', 'Fourth']);
    dismissToast(id1);
    expect(toasts.value).toHaveLength(3);
  });

  it('invokes undo action once and dismisses immediately', () => {
    const { toasts } = useToast();
    const onUndo = vi.fn();

    const id = showToast('Note archived', {
      variant: 'success',
      actionLabel: 'Undo',
      onAction: onUndo,
    });

    runToastAction(id);
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(toasts.value).toHaveLength(0);
  });
});
