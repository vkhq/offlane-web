// The pages whose names are nearest to an address that is no page, for the
// docs' not-found page to suggest: a mistyped /docs/compres-video should
// offer Compress Video. Names are compared by how many letters must be added,
// taken away, changed or swapped to turn one into the other, against both a
// page's name in its address and its title.

export interface Candidate {
  readonly url: string;
  readonly title: string;
}

/** An address or title as words to compare: lower case, with anything that
 *  isn't a letter or digit made a hyphen. */
function simplify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

/** What the reader asked for: the last part of the address, without /docs,
 *  a file extension or escapes. */
export function askedFor(pathname: string): string {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    // Read it as it came.
  }
  const last = path.replace(/\/+$/, '').split('/').filter(Boolean).at(-1) ?? '';
  return simplify(last === 'docs' ? '' : last.replace(/\.(md|html?|mdx)$/i, ''));
}

/** The number of letters to add, take away, change or swap next to each
 *  other to turn `a` into `b`. */
export function distance(a: string, b: string): number {
  const rows = a.length + 1;
  const columns = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) =>
    Array.from({ length: columns }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < columns; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** How far a page is from what was asked for: the nearer of its name and its
 *  title, where one holding the other whole counts as near. */
function score(asked: string, page: Candidate): number {
  const name = simplify(page.url.split('/').filter(Boolean).at(-1) ?? '');
  const names = [name === 'docs' ? 'introduction' : name, simplify(page.title)];
  return Math.min(
    ...names.map((candidate) =>
      candidate.includes(asked) || asked.includes(candidate)
        ? Math.abs(candidate.length - asked.length) / 4
        : distance(asked, candidate),
    ),
  );
}

/** The `count` pages nearest by name to the address asked for, nearest
 *  first; for an address with no name in it, none. */
export function nearestPages<T extends Candidate>(pathname: string, pages: readonly T[], count = 3): T[] {
  const asked = askedFor(pathname);
  if (!asked) return [];
  return pages
    .map((page) => ({ page, score: score(asked, page) }))
    .sort((a, b) => a.score - b.score || a.page.title.localeCompare(b.page.title))
    .slice(0, count)
    .map(({ page }) => page);
}
