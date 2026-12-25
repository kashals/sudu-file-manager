import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
import {
  acquireScrollLock,
  getFocusableElements,
  releaseScrollLock,
  resolveInitialFocusTarget,
  trapFocusKeydown,
  useDialogFocus,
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

    const prevented = trapFocusKeydown(
      { key: 'Tab', defaultPrevented: true, shiftKey: false },
      null,
      { onClose }
    );
    expect(prevented).toBe(false);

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

  it('excludes focusable elements nested inside inert containers or hidden elements', () => {
    const activeControl = {
      label: 'active',
      closest: () => null,
    };
    const inertControl = {
      label: 'hidden-in-drawer',
      closest: (selector) => (selector === '[inert]' ? {} : null),
    };
    const nativeHiddenControl = {
      label: 'native-hidden',
      hidden: true,
      closest: () => null,
    };
    const originalWindow = globalThis.window;
    globalThis.window = {
      getComputedStyle: (el) => ({
        display: el.display || 'block',
        visibility: 'visible',
      }),
    };
    try {
      const hiddenParent = { nodeType: 1, display: 'none', parentElement: null };
      const styledHiddenChild = {
        label: 'lg-hidden-child',
        nodeType: 1,
        parentElement: hiddenParent,
        closest: () => null,
      };
      const container = createContainer([activeControl, inertControl, nativeHiddenControl, styledHiddenChild]);
      expect(getFocusableElements(container)).toEqual([activeControl]);
    } finally {
      globalThis.window = originalWindow;
    }
  });

  describe('stacked dialogs coordination', () => {
    let originalDocument;

    beforeEach(() => {
      originalDocument = globalThis.document;
    });

    afterEach(() => {
      globalThis.document = originalDocument;
    });

    it('routes Escape and focus restoration strictly to the topmost open dialog', async () => {
      const listeners = new Set();
      const opener = createFocusableButton('opener');
      const editorTrigger = createFocusableButton('editorTrigger');
      const confirmBtn = createFocusableButton('confirmBtn');
      const fakeDoc = {
        activeElement: opener,
        body: { style: { overflow: '' } },
        addEventListener(type, fn) {
          if (type === 'keydown') {
            listeners.add(fn);
          }
        },
        removeEventListener(type, fn) {
          if (type === 'keydown') {
            listeners.delete(fn);
          }
        },
      };
      globalThis.document = fakeDoc;

      const editorOpen = ref(true);
      const confirmOpen = ref(false);
      const editorClose = vi.fn(() => {
        editorOpen.value = false;
      });
      const confirmClose = vi.fn(() => {
        confirmOpen.value = false;
      });
      const editorContainer = ref({
        querySelector: () => editorTrigger,
        querySelectorAll: () => [editorTrigger],
      });
      const confirmContainer = ref({
        querySelector: () => confirmBtn,
        querySelectorAll: () => [confirmBtn],
      });

      const scope = effectScope();
      scope.run(() => {
        useDialogFocus({ isOpen: editorOpen, containerRef: editorContainer, onClose: editorClose });
        useDialogFocus({ isOpen: confirmOpen, containerRef: confirmContainer, onClose: confirmClose });
      });

      await nextTick();
      expect(editorTrigger.focus).toHaveBeenCalledTimes(1);
      fakeDoc.activeElement = editorTrigger;

      confirmOpen.value = true;
      await nextTick();
      await nextTick();
      expect(confirmBtn.focus).toHaveBeenCalledTimes(1);

      const stopPropagation = vi.fn();
      for (const fn of Array.from(listeners)) {
        fn({ key: 'Escape', stopPropagation });
      }
      expect(confirmClose).toHaveBeenCalledTimes(1);
      expect(editorClose).not.toHaveBeenCalled();

      await nextTick();
      expect(editorTrigger.focus).toHaveBeenCalledTimes(2);

      for (const fn of Array.from(listeners)) {
        fn({ key: 'Escape', stopPropagation });
      }
      expect(editorClose).toHaveBeenCalledTimes(1);

      await nextTick();
      expect(opener.focus).toHaveBeenCalledTimes(1);

      scope.stop();
    });
  });
});
