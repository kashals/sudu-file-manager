import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLongPress } from './useLongPress.js';

describe('createLongPress', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('triggers onLongPress after 500ms hold and suppresses the trailing click', () => {
    const onLongPress = vi.fn();
    const lp = createLongPress({ delayMs: 500, onLongPress });

    lp.onPointerDown({ pointerType: 'touch', button: 0, clientX: 100, clientY: 200 });
    expect(lp.isPressing.value).toBe(true);

    vi.advanceTimersByTime(499);
    expect(onLongPress).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(lp.isPressing.value).toBe(false);

    lp.onPointerUp();
    const preventDefault = vi.fn();
    const stopPropagation = vi.fn();
    lp.onClickCapture({ preventDefault, stopPropagation });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(stopPropagation).toHaveBeenCalledTimes(1);

    const normalClick = { preventDefault: vi.fn(), stopPropagation: vi.fn() };
    lp.onClickCapture(normalClick);
    expect(normalClick.preventDefault).not.toHaveBeenCalled();
    lp.dispose();
  });

  it('cancels before firing on short taps, pointer movement, or external cancel', () => {
    const onLongPress = vi.fn();
    const lp = createLongPress({ delayMs: 500, moveTolerancePx: 10, onLongPress });

    lp.onPointerDown({ pointerType: 'touch', button: 0, clientX: 50, clientY: 50 });
    vi.advanceTimersByTime(250);
    lp.onPointerUp();
    vi.advanceTimersByTime(300);
    expect(onLongPress).not.toHaveBeenCalled();

    lp.onPointerDown({ pointerType: 'touch', button: 0, clientX: 50, clientY: 50 });
    lp.onPointerMove({ clientX: 65, clientY: 52 });
    expect(lp.isPressing.value).toBe(false);
    vi.advanceTimersByTime(600);
    expect(onLongPress).not.toHaveBeenCalled();

    lp.onPointerDown({ pointerType: 'mouse', button: 0, clientX: 50, clientY: 50 });
    lp.cancel();
    vi.advanceTimersByTime(600);
    expect(onLongPress).not.toHaveBeenCalled();
    lp.dispose();
  });

  it('ignores non-primary mouse buttons and controls marked data-no-longpress', () => {
    const onLongPress = vi.fn();
    const lp = createLongPress({ onLongPress });

    lp.onPointerDown({ pointerType: 'mouse', button: 2, clientX: 10, clientY: 10 });
    expect(lp.isPressing.value).toBe(false);

    lp.onPointerDown({
      pointerType: 'touch',
      button: 0,
      clientX: 10,
      clientY: 10,
      target: { closest: (sel) => (sel === '[data-no-longpress]' ? {} : null) },
    });
    expect(lp.isPressing.value).toBe(false);

    vi.advanceTimersByTime(600);
    expect(onLongPress).not.toHaveBeenCalled();
    lp.dispose();
  });
});
