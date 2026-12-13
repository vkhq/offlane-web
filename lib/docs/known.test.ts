import { describe, expect, it } from 'vitest';
import { decide, markdownPath, routeDocs } from './known';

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

describe('the proxy’s route for an address under /docs', () => {
  const moved = { 'old-install': 'setup', setup: 'install', 'gone-page': 'nowhere' };

  it('lets a page through, and what is served by something other than a page', () => {
    for (const path of ['/docs', '/docs/install/', '/docs/search', '/docs/go/tool:x', '/docs/og/install', '/docs/llms.txt', '/docs/llms-full.txt']) {
      expect(routeDocs(path, pages, moved)).toEqual({ type: 'next' });
    }
  });

  it('serves a page’s Markdown from /docs/md, and the Introduction’s as index', () => {
    expect(routeDocs('/docs/install.md', pages)).toEqual({ type: 'rewrite', to: '/docs/md/install' });
    expect(routeDocs('/docs/index.md', pages)).toEqual({ type: 'rewrite', to: '/docs/md/index' });
  });

  it('leaves the Markdown of an unknown name to be answered 404 there', () => {
    expect(routeDocs('/docs/nothing.md', pages)).toEqual({ type: 'rewrite', to: '/docs/md/nothing' });
  });

  it('sends a renamed page, and its Markdown, on to its name now', () => {
    expect(routeDocs('/docs/old-install', pages, moved)).toEqual({ type: 'redirect', to: '/docs/install' });
    expect(routeDocs('/docs/old-install.md', pages, moved)).toEqual({ type: 'redirect', to: '/docs/install.md' });
  });

  it('answers an unknown address, or a move to no page, with the not-found page', () => {
    for (const path of ['/docs/nothing', '/docs/gone-page', '/docs/md/install', '/docs/install/more', '/docs/%E0%A4%A']) {
      expect(routeDocs(path, pages, moved)).toEqual({ type: 'rewrite', to: '/docs/not-found' });
    }
  });

  it('gives a page’s Markdown address', () => {
    expect(markdownPath('/docs')).toBe('/docs/index.md');
    expect(markdownPath('/docs/install')).toBe('/docs/install.md');
  });
});
