import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readPage } from '../../lib/docs/read.mjs';
import { check, main } from './check.mjs';

/** A page from its frontmatter and body. */
function page(path, { covers = [], draft = false, body = '' } = {}) {
  const front = ['---', 'title: A Page', 'description: About it.', `covers: [${covers.join(', ')}]`];
  if (draft) front.push('draft: true');
  return readPage(path, [...front, '---', '', body].join('\n'));
}

const features = [
  { id: 'tool:shrink-thing', kind: 'tool', name: 'Shrink Thing', hash: 'h1' },
  { id: 'command:do-thing', kind: 'command', name: 'Do Thing', hash: 'h2' },
  { id: 'command:quiet-thing', kind: 'command', name: 'Quiet Thing', hash: 'h3' },
];

/** Inputs where everything is right, with `changes` made. */
function inputs(changes = {}) {
  return {
    pages: [
      page('(start)/index.mdx', { body: '## Top\n\nSee [shrink](/docs/shrink-thing#how).' }),
      page('(tools)/(video)/shrink-thing.mdx', {
        covers: ['tool:shrink-thing', 'command:do-thing'],
        body: '## How\n\n<Shot id="tool:shrink-thing" alt="It" />',
      }),
    ],
    features,
    appFeatures: [],
    notDocumented: { 'command:quiet-thing': 'internal' },
    pageComing: [],
    reviewed: { 'tool:shrink-thing': 'h1', 'command:do-thing': 'h2' },
    moved: { features: {}, pages: {} },
    shots: { 'tool:shrink-thing': { file: 'tool:shrink-thing.abc.webp' } },
    shotFiles: ['tool:shrink-thing.abc.webp'],
    ...changes,
  };
}

/** The problems found, as "level kind file". */
const found = (value, options) => check(value, options).map((f) => `${f.level} ${f.kind} ${f.file}`);

describe('docs:check', () => {
  it('finds nothing wrong with docs that are right', () => {
    expect(check(inputs())).toEqual([]);
  });

  it('warns of a feature on no page, unless it is said to need none', () => {
    expect(found(inputs({ notDocumented: {} }))).toEqual(['warning missing-page content/features.json']);
    expect(found(inputs({ notDocumented: {} }), { strict: true })).toEqual(['error missing-page content/features.json']);
  });

  it('only notes a feature whose page is listed as still to come', () => {
    const value = inputs({ notDocumented: {}, pageComing: ['command:quiet-thing'] });
    expect(found(value, { strict: true })).toEqual(['note page-coming content/page-coming.json']);
  });

  it('names one still listed as to come once a page covers it, or it is gone', () => {
    const value = inputs({ pageComing: ['tool:shrink-thing', 'command:quiet-thing', 'tool:gone'] });
    expect(found(value)).toEqual([
      'error documented-after-all content/page-coming.json',
      'error documented-after-all content/page-coming.json',
      'error unknown-feature content/page-coming.json',
    ]);
  });

  it('names a feature that two pages cover', () => {
    const value = inputs();
    value.pages.push(page('(work)/other.mdx', { covers: ['command:do-thing'] }));
    expect(found(value)).toEqual(['error covered-twice content/docs/(work)/other.mdx']);
  });

  it('names a page that covers, or a block that names, a feature the app doesn’t have', () => {
    const value = inputs();
    value.pages.push(page('(work)/other.mdx', { covers: ['tool:no-thing'], body: '<Options tool="gone" />' }));
    expect(found(value)).toEqual([
      'error unknown-feature content/docs/(work)/other.mdx',
      'error unknown-feature content/docs/(work)/other.mdx',
    ]);
  });

  it('names a covered feature that has changed since its page was checked', () => {
    const [problem] = check(inputs({ reviewed: { 'tool:shrink-thing': 'old', 'command:do-thing': 'h2' } }));
    expect(problem).toMatchObject({ level: 'error', kind: 'unreviewed', file: 'content/docs/(tools)/(video)/shrink-thing.mdx' });
    expect(problem.message).toContain('npm run docs:reviewed -- tool:shrink-thing');
  });

  it('warns of a picture not yet taken, and names one no page shows', () => {
    expect(found(inputs({ shots: {}, shotFiles: [] }))).toEqual(['warning missing-shot content/docs/(tools)/(video)/shrink-thing.mdx']);
    expect(found(inputs({ shotFiles: [] }))).toEqual(['warning missing-shot content/docs/(tools)/(video)/shrink-thing.mdx']);
    expect(found(inputs({ shotFiles: ['tool:shrink-thing.abc.webp', 'stray.webp'] }))).toEqual([
      'error unused-shot public/shots/stray.webp',
    ]);
    const extra = { 'tool:shrink-thing': { file: 'tool:shrink-thing.abc.webp' }, other: { file: 'other.webp' } };
    expect(found(inputs({ shots: extra, shotFiles: ['tool:shrink-thing.abc.webp', 'other.webp'] }))).toEqual([
      'warning unused-shot content/shots.json',
    ]);
    expect(found(inputs({ shots: extra, shotFiles: ['tool:shrink-thing.abc.webp', 'other.webp'] }), { strict: true })).toEqual([
      'warning unused-shot content/shots.json',
    ]);
    // A picture the home page shows is shown somewhere.
    expect(found(inputs({ shots: extra, shotFiles: ['tool:shrink-thing.abc.webp', 'other.webp'], siteShots: ['other'] }))).toEqual([]);
  });

  it('names a broken link or section, and any link to /api', () => {
    const value = inputs();
    value.pages.push(page('(work)/links.mdx', { body: '[a](/docs/nothing) [b](/docs#nowhere) [c](/api/x) [d](#here)' }));
    expect(check(value).map((f) => f.message)).toEqual([
      expect.stringMatching(/^\/docs\/nothing leads to no page/),
      expect.stringMatching(/^\/docs#nowhere names no heading on \/docs/),
      expect.stringMatching(/^\/api\/x leads to \/api/),
      expect.stringMatching(/^#here names no heading on this page/),
    ]);
  });

  it('passes links to the Markdown, the lists for language models and a covered feature', () => {
    const value = inputs();
    value.pages.push(
      page('(work)/links.mdx', { body: '[a](/docs/index.md) [b](/docs/llms.txt) [c](/docs/go/command:do-thing) [d](/docs/shrink-thing.md)' }),
    );
    expect(check(value)).toEqual([]);
  });

  it('counts a draft as a page, with a note of its own', () => {
    const value = inputs();
    value.pages[1] = page('(tools)/(video)/shrink-thing.mdx', {
      covers: ['tool:shrink-thing', 'command:do-thing'],
      draft: true,
      body: '## How\n\n<Shot id="tool:shrink-thing" alt="It" />',
    });
    expect(found(value)).toEqual([
      'note draft-only content/docs/(tools)/(video)/shrink-thing.mdx',
      'note draft-only content/docs/(tools)/(video)/shrink-thing.mdx',
      'error broken-link content/docs/(start)/index.mdx',
    ]);
  });

  it('names a feature listed as not documented that a page covers after all', () => {
    expect(found(inputs({ notDocumented: { 'command:quiet-thing': 'internal', 'command:do-thing': 'internal' } }))).toEqual([
      'error documented-after-all content/not-documented.json',
    ]);
  });

  it('names a hand-kept feature that features.json doesn’t have as it is now', () => {
    const appFeatures = [{ id: 'tool:shrink-thing', kind: 'tool', name: 'Shrink It' }];
    expect(found(inputs({ appFeatures }))).toEqual(['error stale-features content/features.json']);
  });

  it('names an old id or page that leads nowhere', () => {
    expect(found(inputs({ moved: { features: { 'tool:old': 'tool:gone' }, pages: { old: 'gone' } } }))).toEqual([
      'error broken-link content/moved.json',
      'error broken-link content/moved.json',
    ]);
    expect(check(inputs({ moved: { features: { 'tool:old': 'tool:shrink-thing' }, pages: { old: 'shrink-thing' } } }))).toEqual([]);
  });
});

describe('npm run docs:check', () => {
  afterEach(() => vi.restoreAllMocks());

  /** A project with one page that covers a feature no one has reviewed. */
  function project() {
    const root = mkdtempSync(join(tmpdir(), 'docs-check-'));
    mkdirSync(join(root, 'content/docs/(start)'), { recursive: true });
    writeFileSync(
      join(root, 'content/docs/(start)/index.mdx'),
      '---\ntitle: Home\ndescription: Home.\ncovers: [tool:shrink-thing]\n---\n\nHello.\n',
    );
    writeFileSync(join(root, 'content/features.json'), JSON.stringify({ v: 1, core: '', app: '', features }));
    return root;
  }

  it('exits 1 on an error, naming the file and the fix', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(main([], project())).toBe(1);
    const lines = log.mock.calls.map(([line]) => line).join('\n');
    expect(lines).toContain('error   content/docs/(start)/index.mdx: tool:shrink-thing (Shrink Thing) has never been checked');
    expect(lines).toContain('warning content/features.json: command:do-thing (Do Thing) is on no page.');
  });

  it('prints a summary by kind with --report, and exits 0', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(main(['--report'], project())).toBe(0);
    const lines = log.mock.calls.map(([line]) => line);
    expect(lines[0]).toBe('1 pages, 3 features.');
    expect(lines.some((line) => /^ {2}missing-page +0 +2 +0$/.test(line))).toBe(true);
    expect(lines.some((line) => /^ {2}unreviewed +1 +0 +0$/.test(line))).toBe(true);
  });
});
