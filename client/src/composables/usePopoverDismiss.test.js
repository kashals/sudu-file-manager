import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
import { usePopoverDismiss } from './usePopoverDismiss.js';

function createFakeDocument() {
  const listeners = new Map();
  let hasOpenDialog = false;

  return {
    setHasDialog(val) {
      hasOpenDialog = val;
    },
    querySelector(selector) {
      if (selector === '[role="dialog"]' && hasOpenDialog) {
        return {};
      }
      return null;
    },
    addEventListener(type, handler) {
      if (!listeners.has(type)) {
        listeners.set(type, new Set());
      }
      listeners.get(type).add(handler);
    },
    removeEventListener(type, handler) {
      listeners.get(type)?.delete(handler);
    },
    dispatch(type, event) {
      for (const handler of Array.from(listeners.get(type) || [])) {
        handler(event);
      }
    },
    listenerCount(type) {
      return listeners.get(type)?.size || 0;
    },
  };
}

describe('usePopoverDismiss', () => {
  let originalDocument;
  let fakeDoc;

  beforeEach(() => {
    originalDocument = globalThis.document;
    fakeDoc = createFakeDocument();
    globalThis.document = fakeDoc;
  });

  afterEach(() => {
    globalThis.document = originalDocument;
  });

  it('closes on outside pointerdown and focusin while ignoring inside events', async () => {
    const insideTarget = { id: 'inside' };
    const outsideTarget = { id: 'outside' };
    const isOpen = ref(false);
    const containerRef = ref({ contains: (node) => node === insideTarget });
    const triggerRef = ref({ focus: vi.fn() });
    const onClose = vi.fn(() => {
      isOpen.value = false;
    });
    const scope = effectScope();

    scope.run(() => usePopoverDismiss({ isOpen, containerRef, triggerRef, onClose }));
    expect(fakeDoc.listenerCount('pointerdown')).toBe(0);

    isOpen.value = true;
    await nextTick();
    expect(fakeDoc.listenerCount('pointerdown')).toBe(1);
    expect(fakeDoc.listenerCount('focusin')).toBe(1);

    fakeDoc.dispatch('pointerdown', { target: insideTarget });
    fakeDoc.dispatch('focusin', { target: insideTarget });
    expect(onClose).not.toHaveBeenCalled();

    fakeDoc.dispatch('pointerdown', { target: outsideTarget });
    expect(onClose).toHaveBeenCalledTimes(1);
    await nextTick();
    expect(fakeDoc.listenerCount('pointerdown')).toBe(0);

    isOpen.value = true;
    await nextTick();
    fakeDoc.dispatch('focusin', { target: outsideTarget });
    expect(onClose).toHaveBeenCalledTimes(2);

    scope.stop();
  });

  it('closes on Escape and restores focus unless a modal dialog is open', async () => {
    const isOpen = ref(true);
    const containerRef = ref({ contains: () => false });
    const triggerRef = ref({ focus: vi.fn() });
    const onClose = vi.fn(() => {
      isOpen.value = false;
    });
    const scope = effectScope();

    scope.run(() => usePopoverDismiss({ isOpen, containerRef, triggerRef, onClose }));

    fakeDoc.setHasDialog(true);
    const stopPropagation = vi.fn();
    fakeDoc.dispatch('keydown', { key: 'Escape', stopPropagation });
    expect(onClose).not.toHaveBeenCalled();
    expect(stopPropagation).not.toHaveBeenCalled();

    fakeDoc.setHasDialog(false);
    const stopImmediatePropagation = vi.fn();
    fakeDoc.dispatch('keydown', { key: 'Escape', stopPropagation, stopImmediatePropagation });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(stopPropagation).toHaveBeenCalledTimes(1);
    expect(stopImmediatePropagation).toHaveBeenCalledTimes(1);
    await nextTick();
    expect(triggerRef.value.focus).toHaveBeenCalledTimes(1);

    scope.stop();
    expect(fakeDoc.listenerCount('keydown')).toBe(0);
  });
});
