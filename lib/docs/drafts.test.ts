import { describe, expect, it } from 'vitest';
import { isDraft, showsDrafts } from './drafts';

describe('drafts', () => {
  it('are left out of the production site only', () => {
    expect(showsDrafts('production')).toBe(false);
    expect(showsDrafts('preview')).toBe(true);
    expect(showsDrafts(undefined)).toBe(true);
  });

  it('are the pages marked draft: true', () => {
    expect(isDraft({ draft: true })).toBe(true);
    expect(isDraft({ draft: false })).toBe(false);
    expect(isDraft({})).toBe(false);
  });
});
