import { describe, expect, it } from 'vitest';
import { getTagStyle, getTagToken } from './tagStyles.js';

describe('tagStyles utilities', () => {
  it('maps preset tags case-insensitively to semantic color tokens', () => {
    expect(getTagToken('Important')).toBe('important');
    expect(getTagToken('  review ')).toBe('review');
    expect(getTagToken('IN PROGRESS')).toBe('progress');
    expect(getTagToken('urgent')).toBe('urgent');
    expect(getTagToken('Draft')).toBe('draft');

    expect(getTagStyle('Review')).toEqual({
      backgroundColor: 'var(--tag-review-bg)',
      color: 'var(--tag-review-fg)',
    });
  });

  it('defaults manual custom tags and non-strings to custom green tokens', () => {
    expect(getTagToken('Backend')).toBe('custom');
    expect(getTagToken('')).toBe('custom');
    expect(getTagToken(null)).toBe('custom');

    expect(getTagStyle('MyTag')).toEqual({
      backgroundColor: 'var(--tag-custom-bg)',
      color: 'var(--tag-custom-fg)',
    });
  });
});
