import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { checkLinks, readDocFile, type DocFile } from '@/lib/docs/links';
import { CONTACT, DOWNLOAD, GITHUB, HOMEBREW, KIND_LINKS, LICENCE } from './home';

// The share helper reads the docs' pages, which only the site's bundler can
// load; the page needs nothing from it but the share picture's size.
vi.mock('@/lib/docs/share', () => ({ SHARE_SIZE: { width: 1200, height: 630 } }));

const { default: Home, metadata } = await import('./page');

const markup = renderToStaticMarkup(<Home />);

/** Every value of one attribute in the page, entities undone. */
function attributes(name: string): string[] {
  return [...markup.matchAll(new RegExp(`\\s${name}="([^"]*)"`, 'g'))].map(([, value]) =>
    value.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#x27;', '’'),
  );
}

/** Where the page's links go: each <a>'s href. React adds <link> elements of
 *  its own to load the first pictures early, which aren't links to follow. */
const hrefs = [...markup.matchAll(/<a\b[^>]*\shref="([^"]*)"/g)].map(([, href]) => href.replaceAll('&amp;', '&'));

/** The words a visitor reads or hears: the text, the pictures' alt text, and
 *  what the page says of itself to search engines and when it is shared. */
const words = [
  markup.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' '),
  ...attributes('alt'),
  ...attributes('aria-label'),
  String(metadata.title),
  String(metadata.description),
]
  .join(' ')
  .replaceAll('&amp;', '&')
  .replace(/\s+/g, ' ');

/** The text alone, without the pictures' alt text, which describes what is
 *  in each picture rather than says anything of Offlane itself. */
const text = markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const docsRoot = 'content/docs';

function mdxFiles(folder = ''): string[] {
  return readdirSync(join(docsRoot, folder), { withFileTypes: true }).flatMap((entry) => {
    const path = folder ? `${folder}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return mdxFiles(path);
    return entry.name.endsWith('.mdx') ? [path] : [];
  });
}

const install = readFileSync(join(docsRoot, '(start)/install.mdx'), 'utf8');

describe('the home page', () => {
  it('links only to pages of the manual that are there, and to their sections', async () => {
    const files = await Promise.all(mdxFiles().map((path) => readDocFile(path, readFileSync(join(docsRoot, path), 'utf8'))));
    const docsLinks = hrefs.filter((href) => href === '/docs' || href.startsWith('/docs/'));
    expect(docsLinks.length).toBeGreaterThan(5);
    const home: DocFile = { path: 'app/page.tsx', url: '/', draft: false, covers: [], sections: [], links: docsLinks };
    expect(checkLinks([...files, home]).filter((problem) => problem.startsWith('app/page.tsx'))).toEqual([]);
  });

  it('links each kind of tool to the first page of its group', () => {
    expect(KIND_LINKS.map((kind) => kind.name)).toEqual(['Video', 'Audio', 'Images', 'PDF', 'Text', 'Files']);
    for (const kind of KIND_LINKS) {
      const name = kind.href.replace('/docs/', '');
      const folder = `(tools)/(${kind.name.toLowerCase()})`;
      const meta = JSON.parse(readFileSync(join(docsRoot, folder, 'meta.json'), 'utf8')) as { pages: string[] };
      expect(meta.pages[0]).toBe(name);
      expect(existsSync(join(docsRoot, folder, `${name}.mdx`))).toBe(true);
    }
  });

  it('links to the rest of the site only where there is a page', () => {
    const own = hrefs.filter((href) => href.startsWith('/') && !href.startsWith('/docs'));
    for (const href of own) {
      if (href === '/') continue;
      expect(existsSync(join('app', href.slice(1), 'page.tsx')), href).toBe(true);
    }
    expect(own).toEqual(expect.arrayContaining(['/privacy', '/terms']));
  });

  it('leaves the site only for Offlane’s own downloads and source, and its address', () => {
    const away = new Set(hrefs.filter((href) => !href.startsWith('/') && !href.startsWith('#')));
    expect([...away].sort()).toEqual([DOWNLOAD, GITHUB, LICENCE, `mailto:${CONTACT}`].sort());
    // The download is the one the manual's Install page gives.
    expect(install).toContain(`(${DOWNLOAD})`);
  });

  it('shows pictures that are there, at their size, each with alt text', async () => {
    const images = [...markup.matchAll(/<img\b[^>]*>/g)].map(([tag]) => ({
      src: /\ssrc="([^"]+)"/.exec(tag)?.[1] ?? '',
      alt: /\salt="([^"]*)"/.exec(tag)?.[1],
      width: Number(/\swidth="(\d+)"/.exec(tag)?.[1]),
      height: Number(/\sheight="(\d+)"/.exec(tag)?.[1]),
      loading: /\sloading="(\w+)"/.exec(tag)?.[1],
    }));
    const shots = images.filter((image) => image.src.startsWith('/shots/'));
    expect(shots).toHaveLength(4);
    for (const image of images) {
      const file = join('public', image.src);
      expect(existsSync(file), image.src).toBe(true);
      expect(image.alt, image.src).toBeDefined();
      const { width, height } = await sharp(file).metadata();
      // A screenshot is drawn at its size in points, half its pixels.
      const scale = image.src.startsWith('/shots/') ? 2 : width / image.width;
      expect([width / scale, height / scale], image.src).toEqual([image.width, image.height]);
    }
    for (const shot of shots) expect(shot.alt?.length, shot.src).toBeGreaterThan(40);
    // Only the first picture is loaded at once.
    expect(shots.map((shot) => shot.loading)).toEqual(['eager', 'lazy', 'lazy', 'lazy']);
  });

  it('gives the Homebrew commands exactly as the manual does', () => {
    const block = /## Homebrew\s+```sh\n([\s\S]*?)\n```/.exec(install)?.[1];
    expect(block).toBe(HOMEBREW);
    expect(text).toContain(HOMEBREW.split('\n')[0]);
  });

  it('has one main heading, and its other headings in order', () => {
    const levels = [...markup.matchAll(/<h([1-6])\b/g)].map(([, level]) => Number(level));
    expect(levels.filter((level) => level === 1)).toHaveLength(1);
    expect(levels[0]).toBe(1);
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
    expect(markup).toMatch(/<a href="#main"/);
    expect(markup).toMatch(/<main id="main"/);
  });
});

describe('what the home page never says', () => {
  it('gives no address to write to but Offlane’s own', () => {
    const addresses = words.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? [];
    expect(new Set(addresses)).toEqual(new Set([CONTACT]));
  });

  it('says nothing of what Offlane costs, or will cost', () => {
    expect(words).not.toMatch(/[$€£¥]|\b(free|price|prices|pricing|cost|costs|pay|paid|plan|plans|trial|subscription)\b/i);
  });

  it('promises nothing that isn’t there yet', () => {
    expect(words).not.toMatch(/\b(soon|coming|future|later this|planned|roadmap|beta)\b/i);
  });

  it('speaks only of files on your Mac', () => {
    // Offlane works on the files already on your Mac, and the page says
    // nothing of any other place.
    expect(words).not.toMatch(/\b(web|online|internet|website|url|urls)\b/i);
  });

  it('names nothing but what it means to', () => {
    // Every name in the page is one chosen on purpose. A new one is added
    // here only once it is certain to be Offlane's own, Apple's or a word on
    // Offlane's screens, never another product.
    const allowed = new Set(
      `Offlane Offlane’s Mac Macs macOS Apple Homebrew Terminal GitHub GPL Docs Privacy Terms Download Copy Skip Footer
       Install Or With For Other Using Storage Toolkits Media Video Audio Images PDF PDFs JPG Text Files Most Nothing Every
       Press Add A When The What’s Show Finder Open Merge Merged Make Compress Invoice Harbour System Settings Results
       Batch Rename Space ⌥Space Your See Offlane: It Applications Next GPL-3 Pages`.split(/\s+/),
    );
    const names = words
      .split(/[\s,.;:!?()“”"]+/)
      .filter((word) => /[A-Z]/.test(word) && !/^[A-Z]-?\d/.test(word))
      .map((word) => word.replace(/[’']s$/, '’s'));
    const unknown = [...new Set(names)].filter((word) => !allowed.has(word) && !allowed.has(word.replace(/’s$/, '')));
    expect(unknown).toEqual([]);
  });

  it('gives no number of its own making', () => {
    // The only numbers in the page's own words are the macOS version it
    // needs and its licence's version; the pictures' alt text describes
    // what is in each picture.
    const numbers = text.replace(HOMEBREW, '').match(/\d+(\.\d+)*/g) ?? [];
    expect(new Set(numbers)).toEqual(new Set(['13', '3.0']));
  });
});
