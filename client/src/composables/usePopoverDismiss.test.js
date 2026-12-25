import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
import { usePopoverDismiss } from './usePopoverDismiss.js';

function createFakeDocument() {
  const listeners = new Map();
  let openDialogs = [];

  return {
    setOpenDialogs(dialogs) {
      openDialogs = dialogs;
    },
    querySelectorAll(selector) {
      if (selector === '[role="dialog"]') {
        return openDialogs;
      }
      return [];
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

  it('closes on Escape when outside dialogs or hosted inside the topmost dialog only', async () => {
    const dialogA = { id: 'dialogA' };
    const dialogB = { id: 'dialogB' };
    let hostDialog = null;
    const isOpen = ref(true);
    const containerRef = ref({
      contains: () => false,
      closest: (selector) => (selector === '[role="dialog"]' ? hostDialog : null),
    });
    const triggerRef = ref({ focus: vi.fn() });
    const onClose = vi.fn(() => {
      isOpen.value = false;
    });
    const scope = effectScope();

    scope.run(() => usePopoverDismiss({ isOpen, containerRef, triggerRef, onClose }));

    fakeDoc.setOpenDialogs([dialogA]);
    const stopPropagation = vi.fn();
    const stopImmediatePropagation = vi.fn();
    fakeDoc.dispatch('keydown', { key: 'Escape', stopPropagation, stopImmediatePropagation });
    expect(onClose).not.toHaveBeenCalled();

    hostDialog = dialogA;
    fakeDoc.setOpenDialogs([dialogA, dialogB]);
    fakeDoc.dispatch('keydown', { key: 'Escape', stopPropagation, stopImmediatePropagation });
    expect(onClose).not.toHaveBeenCalled();

    fakeDoc.setOpenDialogs([dialogA]);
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
