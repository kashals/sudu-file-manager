import { describe, expect, it, vi } from 'vitest';
import { dispatchShortcut, isEditableTarget } from './useKeyboardShortcuts.js';

function createKeyEvent(key, overrides = {}) {
  return {
    key,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    target: { tagName: 'BODY', isContentEditable: false },
    preventDefault: vi.fn(),
    ...overrides,
  };
}

describe('useKeyboardShortcuts', () => {
  it('identifies editable input targets reliably', () => {
    expect(isEditableTarget({ tagName: 'INPUT' })).toBe(true);
    expect(isEditableTarget({ tagName: 'TEXTAREA' })).toBe(true);
    expect(isEditableTarget({ tagName: 'SELECT' })).toBe(true);
    expect(isEditableTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
    expect(isEditableTarget({ tagName: 'BUTTON', isContentEditable: false })).toBe(false);
  });

  it('triggers shortcuts modal on question mark outside inputs', () => {
    const onToggleShortcuts = vi.fn();
    const event = createKeyEvent('?');

    const handled = dispatchShortcut(event, { onToggleShortcuts });

    expect(handled).toBe(true);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(onToggleShortcuts).toHaveBeenCalledTimes(1);
  });

  it('ignores question mark when typing inside editable elements', () => {
    const onToggleShortcuts = vi.fn();
    const inputEvent = createKeyEvent('?', { target: { tagName: 'INPUT' } });
    const textareaEvent = createKeyEvent('?', { target: { tagName: 'TEXTAREA' } });
    const editableDivEvent = createKeyEvent('?', { target: { tagName: 'DIV', isContentEditable: true } });

    expect(dispatchShortcut(inputEvent, { onToggleShortcuts })).toBe(false);
    expect(dispatchShortcut(textareaEvent, { onToggleShortcuts })).toBe(false);
    expect(dispatchShortcut(editableDivEvent, { onToggleShortcuts })).toBe(false);
    expect(onToggleShortcuts).not.toHaveBeenCalled();
  });

  it('triggers theme toggle on Alt+T, new note on Alt+N, and escape handler on Escape', () => {
    const onToggleTheme = vi.fn();
    const onNewNote = vi.fn();
    const onEscape = vi.fn(() => true);

    const themeEvent = createKeyEvent('t', { altKey: true });
    expect(dispatchShortcut(themeEvent, { onToggleTheme })).toBe(true);
    expect(themeEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(onToggleTheme).toHaveBeenCalledTimes(1);

    const newNoteEvent = createKeyEvent('n', { altKey: true });
    expect(dispatchShortcut(newNoteEvent, { onNewNote })).toBe(true);
    expect(newNoteEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(onNewNote).toHaveBeenCalledTimes(1);
    expect(dispatchShortcut(createKeyEvent('n', { altKey: true, shiftKey: true }), { onNewNote })).toBe(
      false
    );

    const escEvent = createKeyEvent('Escape', { target: { tagName: 'INPUT' } });
    expect(dispatchShortcut(escEvent, { onEscape })).toBe(true);
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it('triggers focus search on slash outside inputs and Ctrl/Cmd+K anywhere', () => {
    const onFocusSearch = vi.fn();

    const slashEvent = createKeyEvent('/');
    expect(dispatchShortcut(slashEvent, { onFocusSearch })).toBe(true);
    expect(slashEvent.preventDefault).toHaveBeenCalledTimes(1);

    const slashInInput = createKeyEvent('/', { target: { tagName: 'INPUT' } });
    expect(dispatchShortcut(slashInInput, { onFocusSearch })).toBe(false);

    const ctrlK = createKeyEvent('k', { ctrlKey: true });
    expect(dispatchShortcut(ctrlK, { onFocusSearch })).toBe(true);
    expect(ctrlK.preventDefault).toHaveBeenCalledTimes(1);

    const cmdK = createKeyEvent('K', { metaKey: true, target: { tagName: 'INPUT' } });
    expect(dispatchShortcut(cmdK, { onFocusSearch })).toBe(true);
    expect(dispatchShortcut(createKeyEvent('k', { ctrlKey: true, shiftKey: true }), { onFocusSearch })).toBe(
      false
    );
    expect(onFocusSearch).toHaveBeenCalledTimes(3);
  });
});
