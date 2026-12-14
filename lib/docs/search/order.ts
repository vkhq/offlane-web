import type { SortedResult } from 'fumadocs-core/search';

// The order pages come in. The engine ranks a page by how often, and how
// near each other, the words are anywhere on it, which can put a page that
// mentions a tool above the tool's own page. A reader who types a page's
// name wants that page, so the pages whose title answers come first; among
// the rest, and within each kind, the engine's order stands.

/** Most lines the search box lists. */
export const MAX_RESULTS = 60;

const plain = (text: string) =>
  text
    .replace(/<\/?mark>/g, '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** How well a title answers: 0 is the title itself, 3 is not at all. */
export function titleRank(title: string, query: string): number {
  const words = plain(title).split(' ');
  const asked = plain(query).split(' ').filter(Boolean);
  if (asked.length === 0) return 3;
  if (words.join(' ') === asked.join(' ')) return 0;
  if (words.join(' ').startsWith(asked.join(' '))) return 1;
  return asked.every((ask) => words.some((word) => word.startsWith(ask))) ? 2 : 3;
}

/** The engine's results with the pages whose title answers put first, each
 *  page keeping the lines found on it, and no more than the box lists. */
export function titlesFirst(results: readonly SortedResult[], query: string): SortedResult[] {
  const pages: SortedResult[][] = [];
  for (const result of results) {
    const last = pages.at(-1);
    if (result.type === 'page' || !last) pages.push([result]);
    else last.push(result);
  }
  const rank = (page: SortedResult[]) =>
    page[0].type === 'page' && typeof page[0].content === 'string' ? titleRank(page[0].content, query) : 3;
  return pages
    .map((page) => ({ page, rank: rank(page) }))
    .sort((a, b) => a.rank - b.rank)
    .flatMap(({ page }) => page)
    .slice(0, MAX_RESULTS);
}
