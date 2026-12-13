// What proxy.ts does with an address under /docs. The pages are streamed, so
// once one has started the answer is 200 whatever it then finds; an address
// that is no page has to be caught before that, here, to be answered 404.

/** The address that renders the docs' not-found page. */
export const NOT_FOUND_PATH = '/docs/not-found';

/**
 * The addresses under /docs that are served by something other than a page,
 * and so are let through whatever they are: the search index, the addresses
 * that lead to the page covering a feature, and each page's Markdown.
 */
export function isServedElsewhere(pathname: string): boolean {
  return (
    pathname === '/docs/search' ||
    pathname === '/docs/go' ||
    pathname.startsWith('/docs/go/') ||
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
