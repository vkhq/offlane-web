import { followMoves } from './moves.mjs';

// What proxy.ts does with an address under /docs. The pages are streamed, so
// once one has started the answer is 200 whatever it then finds; an address
// that is no page has to be caught before that, here, to be answered 404.
// A page's Markdown, /docs/<name>.md, is served by app/docs/md/[name], since
// a route can't be named for part of a segment; and a page that has been
// renamed is sent on, for good, to the name it has now.

/** The address that renders the docs' not-found page. */
export const NOT_FOUND_PATH = '/docs/not-found';

/** Where a page's Markdown is served from: /docs/install.md is answered by
 *  /docs/md/install, and /docs/index.md (the Introduction's) by
 *  /docs/md/index. Reached only through the proxy's rewrite. */
export const MARKDOWN_PATH = '/docs/md';

/** The addresses that a page can't take, since something else answers them. */
export const TAKEN_NAMES = ['search', 'go', 'md', 'og', 'not-found', 'llms.txt', 'llms-full.txt'];

/**
 * The addresses under /docs that are served by something other than a page,
 * and so are let through whatever they are: the search index, the addresses
 * that lead to the page covering a feature, the pages' share pictures, the
 * lists for language models, and each page's Markdown.
 */
export function isServedElsewhere(pathname: string): boolean {
  return (
    pathname === '/docs/search' ||
    pathname === '/docs/go' ||
    pathname.startsWith('/docs/go/') ||
    pathname.startsWith('/docs/og/') ||
    pathname === '/docs/llms.txt' ||
    pathname === '/docs/llms-full.txt' ||
    pathname.endsWith('.md')
  );
}

/** An address as the pages are listed: no trailing slash but on /docs
 *  itself, and with its escapes undone. Null for one that can't be. */
export function normalise(pathname: string): string | null {
  let path: string;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

export type Decision = 'continue' | 'not-found';

/**
 * Whether an address under /docs goes on to be served as it is, or is
 * answered with the not-found page and a 404. `pages` are the addresses of
 * the pages built, such as /docs and /docs/install.
 */
export function decide(pathname: string, pages: ReadonlySet<string>): Decision {
  if (isServedElsewhere(pathname)) return 'continue';
  const path = normalise(pathname);
  return path !== null && pages.has(path) ? 'continue' : 'not-found';
}

export type Route =
  | { readonly type: 'next' }
  | { readonly type: 'rewrite'; readonly to: string }
  | { readonly type: 'redirect'; readonly to: string };

const NEXT: Route = { type: 'next' };
const NOT_FOUND: Route = { type: 'rewrite', to: NOT_FOUND_PATH };

/**
 * What the proxy does with an address under /docs: lets it through, serves
 * it from somewhere else (a page's Markdown, or the not-found page), or sends
 * it on for good to where a renamed page is now. `pages` are the addresses of
 * the pages built; `moved` maps a page's old name to its new one.
 */
export function routeDocs(
  pathname: string,
  pages: ReadonlySet<string>,
  moved: Readonly<Record<string, string>> = {},
): Route {
  const path = normalise(pathname);
  if (path === null) return NOT_FOUND;

  const markdown = /^\/docs\/([^/]+)\.md$/.exec(path);
  if (markdown) {
    const name = markdown[1];
    if (name !== 'index' && !pages.has(`/docs/${name}`)) {
      const now = movedTo(name, pages, moved);
      if (now !== null) return { type: 'redirect', to: now === '/docs' ? '/docs/index.md' : `${now}.md` };
    }
    // An unknown name is answered 404 there, as plain text.
    return { type: 'rewrite', to: `${MARKDOWN_PATH}/${encodeURIComponent(name)}` };
  }
  if (isServedElsewhere(path)) return NEXT;
  if (pages.has(path)) return NEXT;

  const name = /^\/docs\/([^/]+)$/.exec(path)?.[1];
  const now = name === undefined ? null : movedTo(name, pages, moved);
  return now === null ? NOT_FOUND : { type: 'redirect', to: now };
}

/** The address a renamed page has now, if it was renamed and that page is
 *  there; the chain of names is followed to its end. */
function movedTo(
  name: string,
  pages: ReadonlySet<string>,
  moved: Readonly<Record<string, string>>,
): string | null {
  if (!Object.hasOwn(moved, name)) return null;
  const now = followMoves(name, moved);
  const url = now === 'index' ? '/docs' : `/docs/${now}`;
  return pages.has(url) ? url : null;
}

/** The address of a page's Markdown: /docs/install.md for /docs/install,
 *  and /docs/index.md for /docs itself. */
export function markdownPath(url: string): string {
  return url === '/docs' ? '/docs/index.md' : `${url}.md`;
}
