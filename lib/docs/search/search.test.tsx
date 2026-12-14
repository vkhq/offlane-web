// The search box's index, built in the browser from the records the site
// serves: the records are checked before they are used, become what the
// engine was given before, and find what they should; the box's state moves
// from loading to ready or failed, and back to loading when tried again; the
// worker's answers come back to the search that asked; and the line under
// the box says what is happening.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { SearchStatus } from '@/components/docs/SearchDialog';
import { engineInWorker, type WorkerLike } from './connect';
import { buildEngine, type Engine } from './engine';
import { MAX_RESULTS, titleRank, titlesFirst } from './order';
import type { FromWorker, ToWorker } from './protocol';
import { indexesOf, isSearchRecords, type SearchRecords } from './records';
import { createSearchIndex } from './store';

const RECORDS: SearchRecords = {
  v: 1,
  pages: [
    {
      url: '/docs/shrink-thing',
      title: 'Shrink Thing',
      description: 'Make videos smaller.',
      breadcrumbs: ['Tools', 'Video'],
      headings: [{ id: 'fit-under-a-size', content: 'Fit under a size' }],
      texts: [
        { content: 'Shrink Thing makes a video smaller.' },
        { heading: 'fit-under-a-size', content: 'Choose a size, and the video is made to fit under it.' },
      ],
    },
    {
      url: '/docs/paste-thing',
      title: 'Paste Thing',
      breadcrumbs: ['Launcher'],
      headings: [],
      texts: [{ content: 'Paste plain text, with no fonts or colours.' }],
    },
  ],
};

const respond = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('the records', () => {
  it('are read only when they have the shape this search box knows', () => {
    expect(isSearchRecords(RECORDS)).toBe(true);
    expect(isSearchRecords({ ...RECORDS, v: 2 })).toBe(false);
    expect(isSearchRecords({ v: 1, pages: [{ url: '/docs/x', title: 'X' }] })).toBe(false);
    expect(isSearchRecords({ v: 1, pages: [{ ...RECORDS.pages[1], texts: [{ heading: 1, content: 'x' }] }] })).toBe(false);
    expect(isSearchRecords(null)).toBe(false);
  });

  it('become what the engine was given when the index was made with the site', () => {
    expect(indexesOf(RECORDS)[0]).toEqual({
      id: '/docs/shrink-thing',
      url: '/docs/shrink-thing',
      title: 'Shrink Thing',
      description: 'Make videos smaller.',
      breadcrumbs: ['Tools', 'Video'],
      structuredData: {
        headings: [{ id: 'fit-under-a-size', content: 'Fit under a size' }],
        contents: [
          { heading: undefined, content: 'Shrink Thing makes a video smaller.' },
          { heading: 'fit-under-a-size', content: 'Choose a size, and the video is made to fit under it.' },
        ],
      },
    });
  });
});

describe('the engine', () => {
  it('finds a page, and the heading and text under it, with their addresses', async () => {
    const engine = await buildEngine('/docs/search', respond(RECORDS));
    const results = await engine.search('fit under');
    expect(results[0]).toMatchObject({ type: 'page', url: '/docs/shrink-thing', content: 'Shrink Thing', breadcrumbs: ['Tools', 'Video'] });
    expect(results).toContainEqual(
      expect.objectContaining({ type: 'heading', url: '/docs/shrink-thing#fit-under-a-size', content: 'Fit under a size' }),
    );
    expect(results.map((result) => result.url)).not.toContain('/docs/paste-thing');
    expect((await engine.search('plain text'))[0]).toMatchObject({ url: '/docs/paste-thing' });
  });

  it('says what went wrong when the records can’t be had', async () => {
    await expect(buildEngine('/docs/search', respond('nope', 503))).rejects.toThrow('The server answered 503.');
    await expect(buildEngine('/docs/search', respond('<html>'))).rejects.toThrow(/can’t be read/);
    await expect(buildEngine('/docs/search', respond({ v: 9, pages: [] }))).rejects.toThrow(/can’t be read/);
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    await expect(buildEngine('/docs/search', offline)).rejects.toThrow('Check the connection.');
  });
});

describe('the search’s state', () => {
  const engine: Engine = { search: async (query) => [{ id: query, type: 'page', content: query, url: '/docs' }] };

  it('loads once, however often it is asked, and searches once ready', async () => {
    const build = vi.fn(async () => engine);
    const index = createSearchIndex(build);
    const seen: string[] = [];
    index.subscribe(() => seen.push(index.getState().status));
    expect(index.getState()).toEqual({ status: 'idle' });
    index.load();
    index.load();
    await expect(index.search('heic')).resolves.toMatchObject([{ content: 'heic' }]);
    expect(build).toHaveBeenCalledTimes(1);
    expect(seen).toEqual(['loading', 'ready']);
  });

  it('fails with the reason, fails searches at once, and loads again only when tried again', async () => {
    const build = vi.fn<() => Promise<Engine>>().mockRejectedValueOnce(new Error('Check the connection.')).mockResolvedValue(engine);
    const index = createSearchIndex(build);
    index.load();
    await vi.waitFor(() => expect(index.getState().status).toBe('failed'));
    expect(index.getState()).toEqual({ status: 'failed', message: 'Check the connection.' });
    await expect(index.search('heic')).rejects.toThrow('Check the connection.');
    index.load();
    expect(build).toHaveBeenCalledTimes(1);
    index.retry();
    expect(index.getState().status).toBe('loading');
    await vi.waitFor(() => expect(index.getState().status).toBe('ready'));
    await expect(index.search('redact')).resolves.toHaveLength(1);
    expect(build).toHaveBeenCalledTimes(2);
  });
});

/** A worker that answers as the real one would, from the test. */
function fakeWorker() {
  const sent: ToWorker[] = [];
  const listeners: { message: ((event: { data: FromWorker }) => void)[]; error: ((event: { preventDefault(): void }) => void)[] } = {
    message: [],
    error: [],
  };
  const worker = {
    postMessage: (message: ToWorker) => sent.push(message),
    addEventListener: (type: 'message' | 'error', listener: never) => listeners[type].push(listener),
    terminate: vi.fn(),
  } as unknown as WorkerLike & { terminate: ReturnType<typeof vi.fn> };
  const answer = (data: FromWorker) => listeners.message.forEach((listener) => listener({ data }));
  const crash = () => listeners.error.forEach((listener) => listener({ preventDefault() {} }));
  return { worker, sent, answer, crash };
}

describe('the worker, from the page', () => {
  it('is told where the records are, and answers each search to the one that asked', async () => {
    const { worker, sent, answer } = fakeWorker();
    const ready = engineInWorker('/docs/search', worker);
    expect(sent).toEqual([{ type: 'load', from: '/docs/search' }]);
    answer({ type: 'ready' });
    const engine = await ready;
    const first = engine.search('compress');
    const second = engine.search('redact');
    expect(sent.slice(1)).toEqual([
      { type: 'search', id: 0, query: 'compress' },
      { type: 'search', id: 1, query: 'redact' },
    ]);
    answer({ type: 'results', id: 1, results: [{ id: 'b', type: 'page', content: 'Redact', url: '/docs/redact' }] });
    answer({ type: 'error', id: 0, message: 'Broken.' });
    await expect(second).resolves.toMatchObject([{ content: 'Redact' }]);
    await expect(first).rejects.toThrow('Broken.');
  });

  it('is stopped when it can’t get ready, and says why', async () => {
    const failing = fakeWorker();
    const ready = engineInWorker('/docs/search', failing.worker);
    failing.answer({ type: 'failed', message: 'The server answered 404.' });
    await expect(ready).rejects.toThrow('The server answered 404.');
    expect(failing.worker.terminate).toHaveBeenCalled();

    const crashing = fakeWorker();
    const crashed = engineInWorker('/docs/search', crashing.worker);
    crashing.crash();
    await expect(crashed).rejects.toThrow(/stopped working/);
  });
});

describe('the line under the search box', () => {
  const draw = (state: Parameters<typeof SearchStatus>[0]['state']) =>
    renderToStaticMarkup(<SearchStatus state={state} onRetry={() => undefined} />);

  it('says the search is being got ready, then nothing once it is', () => {
    expect(draw({ status: 'loading' })).toContain('Getting the search ready…');
    expect(draw({ status: 'loading' })).toContain('role="status"');
    expect(draw({ status: 'ready' })).toBe('');
    expect(draw({ status: 'idle' })).toBe('');
  });

  it('says why it couldn’t be, with a way to try again', () => {
    const html = draw({ status: 'failed', message: 'The server answered 503.' });
    expect(html).toContain('role="alert"');
    expect(html).toContain('The search couldn’t be loaded.');
    expect(html).toContain('The server answered 503.');
    expect(html).toMatch(/<button type="button"[^>]*>Try again<\/button>/);
  });
});

describe('the order', () => {
  const page = (title: string, lines = 1) => [
    { id: title, type: 'page' as const, url: `/docs/${title}`, content: title },
    ...Array.from({ length: lines }, (_, i) => ({ id: `${title}-${i}`, type: 'text' as const, url: `/docs/${title}`, content: `line ${i}` })),
  ];
  const pagesOf = (results: ReturnType<typeof titlesFirst>) => results.filter((r) => r.type === 'page').map((r) => r.content);

  it('ranks a title by how much of it was typed', () => {
    expect(titleRank('Remove Background', 'remove background')).toBe(0);
    expect(titleRank('Compress <mark>Images</mark>', 'compress')).toBe(1);
    expect(titleRank('Remove Password', 'pass')).toBe(2);
    expect(titleRank('Calculator', 'compress')).toBe(3);
    expect(titleRank('Anything', '  ')).toBe(3);
  });

  it('puts pages whose title answers first, and keeps each page’s lines with it', () => {
    const found = titlesFirst([...page('Calculator', 2), ...page('Compress PDF'), ...page('Toolkits'), ...page('Compress')], 'compress');
    expect(pagesOf(found)).toEqual(['Compress', 'Compress PDF', 'Calculator', 'Toolkits']);
    expect(found.map((r) => r.url).slice(4)).toEqual(['/docs/Calculator', '/docs/Calculator', '/docs/Calculator', '/docs/Toolkits', '/docs/Toolkits']);
  });

  it('finds a title below where the list is cut', () => {
    const found = titlesFirst([...page('Create Archive', 100), ...page('Remove Password')], 'password');
    expect(pagesOf(found)[0]).toBe('Remove Password');
    expect(found).toHaveLength(MAX_RESULTS);
  });
});
