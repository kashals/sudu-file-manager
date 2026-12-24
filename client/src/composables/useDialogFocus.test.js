import { describe, expect, it, vi } from 'vitest';
import {
  acquireScrollLock,
  releaseScrollLock,
  resolveInitialFocusTarget,
  trapFocusKeydown,
} from './useDialogFocus.js';

function createMockDocument() {
  return {
    body: {
      style: {
        overflow: '',
      },
    },
  };
}

function createFocusableButton(label) {
  return {
    label,
    focus: vi.fn(),
  };
}

function createContainer(elements) {
  return {
    querySelectorAll: () => elements,
  };
}

describe('useDialogFocus helpers', () => {
  it('ref-counts body scroll lock across stacked overlays without underflow', () => {
    const doc = createMockDocument();

    acquireScrollLock(doc);
    expect(doc.body.style.overflow).toBe('hidden');

    acquireScrollLock(doc);
    releaseScrollLock(doc);
    expect(doc.body.style.overflow).toBe('hidden');

    releaseScrollLock(doc);
    expect(doc.body.style.overflow).toBe('');

    doc.body.style.overflow = 'auto';
    releaseScrollLock(doc);
    expect(doc.body.style.overflow).toBe('auto');
  });

  it('closes on Escape only when canClose allows it', () => {
    const onClose = vi.fn();
    const stopPropagation = vi.fn();

    const blocked = trapFocusKeydown(
      { key: 'Escape', stopPropagation },
      null,
      { onClose, canClose: () => false }
    );
    expect(blocked).toBe(true);
    expect(stopPropagation).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    const allowed = trapFocusKeydown(
      { key: 'Escape', stopPropagation },
      null,
      { onClose, canClose: () => true }
    );
    expect(allowed).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('wraps Tab and Shift+Tab inside container and pulls outside focus back in', () => {
    const first = createFocusableButton('first');
    const last = createFocusableButton('last');
    const container = createContainer([first, last]);
    const preventTab = vi.fn();

    const wrappedForward = trapFocusKeydown(
      { key: 'Tab', shiftKey: false, preventDefault: preventTab },
      container,
      { activeElement: last }
    );
    expect(wrappedForward).toBe(true);
    expect(preventTab).toHaveBeenCalledTimes(1);
    expect(first.focus).toHaveBeenCalledTimes(1);

    const preventShiftTab = vi.fn();
    const wrappedBackward = trapFocusKeydown(
      { key: 'Tab', shiftKey: true, preventDefault: preventShiftTab },
      container,
      { activeElement: first }
    );
    expect(wrappedBackward).toBe(true);
    expect(preventShiftTab).toHaveBeenCalledTimes(1);
    expect(last.focus).toHaveBeenCalledTimes(1);

    const outsideButton = createFocusableButton('outside');
    const preventOutside = vi.fn();
    const reclaimed = trapFocusKeydown(
      { key: 'Tab', shiftKey: true, preventDefault: preventOutside },
      container,
      { activeElement: outsideButton }
    );
    expect(reclaimed).toBe(true);
    expect(preventOutside).toHaveBeenCalledTimes(1);
    expect(last.focus).toHaveBeenCalledTimes(2);
  });

  it('prefers data-initial-focus attribute when resolving initial dialog focus target', () => {
    const first = createFocusableButton('first');
    const marked = createFocusableButton('marked');
    const withMarked = {
      querySelector: (selector) => (selector === '[data-initial-focus]' ? marked : null),
      querySelectorAll: () => [first, marked],
    };
    expect(resolveInitialFocusTarget(withMarked)).toBe(marked);

    const withoutMarked = {
      querySelector: () => null,
      querySelectorAll: () => [first, marked],
    };
    expect(resolveInitialFocusTarget(withoutMarked)).toBe(first);

    const containerOnly = {
      focus: vi.fn(),
      querySelector: () => null,
      querySelectorAll: () => [],
    };
    expect(resolveInitialFocusTarget(containerOnly)).toBe(containerOnly);
    expect(resolveInitialFocusTarget(null)).toBeNull();

    const preventEmptyTab = vi.fn();
    expect(
      trapFocusKeydown({ key: 'Tab', shiftKey: false, preventDefault: preventEmptyTab }, containerOnly)
    ).toBe(true);
    expect(preventEmptyTab).toHaveBeenCalledTimes(1);
    expect(containerOnly.focus).toHaveBeenCalledTimes(1);
  });
});
