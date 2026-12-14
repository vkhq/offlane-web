import { describe, expect, it } from 'vitest';
import { checkLinks, readDocFile, urlOf, type DocFile } from './links';

const file = (fields: Partial<DocFile> & Pick<DocFile, 'url'>): DocFile => ({
  path: `${fields.url.slice('/docs/'.length) || 'index'}.mdx`,
  draft: false,
  covers: [],
  sections: [],
  links: [],
  ...fields,
});

describe('a page’s address', () => {
  it('leaves out the group folders', () => {
    expect(urlOf('(start)/index.mdx')).toBe('/docs');
    expect(urlOf('(start)/install.mdx')).toBe('/docs/install');
    expect(urlOf('(tools)/(video)/compress-video.mdx')).toBe('/docs/compress-video');
  });
});

describe('reading a page', () => {
  it('finds its sections and links as the site would', async () => {
    const page = await readDocFile(
      '(start)/install.mdx',
      [
        '---',
        'title: Install',
        'description: Install it.',
        'covers: [tool:compress-video]',
        'draft: true',
        '---',
        '',
        '## Homebrew',
        '',
        'See [the launcher](/docs/launcher#open-it) and [above](#homebrew).',
        '',
        '## Disk image [#dmg]',
        '',
        '## Homebrew',
        '',
        '<Card href="/docs/install#dmg" title="Disk image" />',
        '',
        '[ref]: /docs/search',
      ].join('\n'),
    );
    expect(page).toEqual({
      path: '(start)/install.mdx',
      url: '/docs/install',
      draft: true,
      covers: ['tool:compress-video'],
      sections: ['homebrew', 'dmg', 'homebrew-1'],
      links: ['/docs/launcher#open-it', '#homebrew', '/docs/install#dmg', '/docs/search'],
    });
  });
});

describe('the link check', () => {
  const install = file({ url: '/docs/install', sections: ['homebrew', 'uninstall'] });
  const draft = file({ url: '/docs/clipboard-history', draft: true, covers: ['command:clipboard-history'] });
  const tool = file({ url: '/docs/compress-video', covers: ['tool:compress-video'] });

  const check = (links: string[], from: Partial<DocFile> = {}) =>
    checkLinks([install, draft, tool, file({ url: '/docs', sections: ['top'], links, ...from })]);

  it('passes links to pages and their sections', () => {
    expect(check(['/docs/install', '/docs/install#uninstall', '/docs/install/', '#top'])).toEqual([]);
  });

  it('passes search, the Markdown of a page, and outside links', () => {
    expect(check(['/docs/search', '/docs/install.md', 'https://example.com/', '/privacy'])).toEqual([]);
  });

  it('passes a link to a covered feature', () => {
    expect(check(['/docs/go/tool:compress-video'])).toEqual([]);
  });

  it('names a link to no page', () => {
    expect(check(['/docs/nothing'])).toEqual(['index.mdx: /docs/nothing leads to no page']);
  });

  it('names a section that is no heading', () => {
    expect(check(['/docs/install#nothing', '#nothing'])).toEqual([
      'index.mdx: /docs/install#nothing names no heading on /docs/install',
      'index.mdx: #nothing names no heading on this page',
    ]);
  });

  it('names a link from a published page to a draft, but not from a draft', () => {
    expect(check(['/docs/clipboard-history'])).toEqual([
      'index.mdx: /docs/clipboard-history leads to a draft, which production leaves out',
    ]);
    expect(check(['/docs/clipboard-history'], { draft: true })).toEqual([]);
  });

  it('names a feature that only a draft, or nothing, covers', () => {
    expect(check(['/docs/go/command:clipboard-history', '/docs/go/tool:nothing'])).toHaveLength(2);
  });

  it('names any link to /api', () => {
    expect(check(['/api/status'])).toEqual([
      'index.mdx: /api/status leads to /api, which the site passes to another server',
    ]);
  });
});
