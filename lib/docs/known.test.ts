import { describe, expect, it } from 'vitest';
import { decide } from './known';

const pages = new Set(['/docs', '/docs/install', '/docs/clipboard-history']);

describe("the proxy's decision", () => {
  it('lets a page through', () => {
    expect(decide('/docs', pages)).toBe('continue');
    expect(decide('/docs/install', pages)).toBe('continue');
  });

  it('lets a page through with a trailing slash or escapes', () => {
    expect(decide('/docs/install/', pages)).toBe('continue');
    expect(decide('/docs/%69nstall', pages)).toBe('continue');
  });

  it('sends an address that is no page to the not-found page', () => {
    expect(decide('/docs/nothing', pages)).toBe('not-found');
    expect(decide('/docs/install/more', pages)).toBe('not-found');
    expect(decide('/docs/Install', pages)).toBe('not-found');
  });

  it("sends an address it can't read to the not-found page", () => {
    expect(decide('/docs/%E0%A4%A', pages)).toBe('not-found');
  });

  it('lets through what is served by something other than a page', () => {
    expect(decide('/docs/search', pages)).toBe('continue');
    expect(decide('/docs/go/tool:compress-video', pages)).toBe('continue');
    expect(decide('/docs/install.md', pages)).toBe('continue');
  });

  it('answers the not-found page itself with a 404', () => {
    expect(decide('/docs/not-found', pages)).toBe('not-found');
  });
});
