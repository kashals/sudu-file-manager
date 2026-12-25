import { describe, expect, it } from 'vitest';
import {
  countWordsAndChars,
  countWordsAndCharsFromPlainText,
  deriveTitleFromBody,
  deriveTitleFromPlainText,
  escapeHtml,
  extractPlainText,
  getCardPreviewText,
  isEmptyRichContent,
  isHtmlContent,
  normalizeStoredContent,
  resolveNoteTitle,
  toEditorContent,
} from './noteContent.js';

describe('noteContent utilities', () => {
  it('detects rich HTML blocks and converts legacy plain text cleanly', () => {
    expect(isHtmlContent('<p>Hello</p>')).toBe(true);
    expect(isHtmlContent('<ul data-type="taskList"><li><p>Task</p></li></ul>')).toBe(true);
    expect(isHtmlContent('Plain text with <script> or a < b')).toBe(false);

    expect(escapeHtml('<a & "b">')).toBe('&lt;a &amp; &quot;b&quot;&gt;');
    expect(toEditorContent('')).toBe('');
    expect(toEditorContent('Line 1\nLine 2 & <tag>')).toBe(
      '<p>Line 1</p><p>Line 2 &amp; &lt;tag&gt;</p>'
    );
    expect(toEditorContent('<h1>Keep HTML</h1>')).toBe('<h1>Keep HTML</h1>');
  });

  it('extracts plain text across blocks and decodes entities without double-unescaping', () => {
    const html =
      '<h1>Heading</h1><p><strong>Hello</strong> world &amp;lt;b&amp;gt;</p><ul><li>One<ul><li>Nested</li></ul></li></ul>';
    expect(extractPlainText(html)).toBe('Heading\nHello world &lt;b&gt;\nOne\nNested');
    expect(extractPlainText('<p>Line 1<br>Line 2</p>')).toBe('Line 1\nLine 2');
    expect(extractPlainText('Plain\r\nText')).toBe('Plain\nText');
  });

  it('normalizes empty rich markup for title-only saves', () => {
    expect(isEmptyRichContent('<p></p><p><br></p>')).toBe(true);
    expect(normalizeStoredContent('<p>   </p>')).toBe('');
    expect(normalizeStoredContent('<p>Kept</p>')).toBe('<p>Kept</p>');
  });

  it('derives first-line titles from body content cleanly', () => {
    expect(deriveTitleFromBody('<p></p><h2>First non-empty line</h2><p>Body copy</p>')).toBe(
      'First non-empty line'
    );
    expect(deriveTitleFromBody(`<p>${'a'.repeat(240)}</p>`)).toHaveLength(60);
    expect(
      deriveTitleFromBody(
        '<p>Deploy the latest release artifacts and verify mobile cards across viewports</p>'
      )
    ).toBe('Deploy the latest release artifacts and verify mobile cards');
    expect(deriveTitleFromBody('<p>   </p>')).toBe('');

    expect(resolveNoteTitle(`  ${'x'.repeat(85)}  `, '<p>Ignored line</p>')).toHaveLength(85);
    expect(resolveNoteTitle('', '<blockquote><p>Quoted title</p></blockquote><p>More</p>')).toBe(
      'Quoted title'
    );
    expect(resolveNoteTitle('  ', '<p></p>')).toBe('');
  });

  it('counts words and visible characters accurately without HTML inflation', () => {
    expect(countWordsAndChars('<p></p>')).toEqual({ words: 0, chars: 0 });
    expect(countWordsAndChars('<p><strong>Hello</strong> world</p>')).toEqual({
      words: 2,
      chars: 11,
    });
    expect(countWordsAndChars('<p>One two</p><p>Three</p>')).toEqual({
      words: 3,
      chars: 12,
    });
    expect(deriveTitleFromPlainText('\n  Direct Line \nSecond')).toBe('Direct Line');
    expect(countWordsAndCharsFromPlainText('Alpha beta\ngamma')).toEqual({
      words: 3,
      chars: 15,
    });
  });

  it('builds clean card previews and omits duplicate auto-derived first lines', () => {
    expect(getCardPreviewText('<p></p>', 'Title Only')).toBe('');
    expect(
      getCardPreviewText('<p>Auto Derived Heading</p><p>Second paragraph detail</p>', 'Auto Derived Heading')
    ).toBe('Second paragraph detail');
    expect(
      getCardPreviewText('<p>Auto Derived Heading</p>', 'Auto Derived Heading')
    ).toBe('');
    expect(
      getCardPreviewText('<p>First point</p><p>Second point</p>', 'Separate Title')
    ).toBe('First point Second point');
    const longSentence = 'Deploy the latest release artifacts and verify mobile cards across viewports';
    const derivedLongTitle = deriveTitleFromBody(`<p>${longSentence}</p>`);
    expect(getCardPreviewText(`<p>${longSentence}</p><p>Next section</p>`, derivedLongTitle)).toBe(
      'across viewports Next section'
    );
    expect(getCardPreviewText(`<p>${longSentence}</p>`, 'Deploy')).toBe(longSentence);
  });
});
