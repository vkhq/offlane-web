import type { AdvancedIndex } from 'fumadocs-core/search/server';

// What /docs/search serves: each page's title, place, headings and text, and
// nothing more. The search box builds its index from these in the reader's
// browser, at the first search, rather than download an index made with the
// site, which is five times the size: an index keeps every word several
// times over, in its trees and lists, where these keep it once.

/** A heading on a page, with the id its address ends in. */
export interface SearchHeading {
  readonly id: string;
  readonly content: string;
}

/** A paragraph, list item, table row or piece of code, with the id of the
 *  heading it is under; none if it comes before the first. */
export interface SearchText {
  readonly heading?: string;
  readonly content: string;
}

/** One page, as search knows it. */
export interface SearchPage {
  readonly url: string;
  readonly title: string;
  readonly description?: string;
  /** Where the page is, such as ['Tools', 'Video']. */
  readonly breadcrumbs: readonly string[];
  readonly headings: readonly SearchHeading[];
  readonly texts: readonly SearchText[];
}

/** The whole of what /docs/search serves. The version changes if the shape
 *  does, so that a search box still open from before can tell. */
export interface SearchRecords {
  readonly v: 1;
  readonly pages: readonly SearchPage[];
}

const isString = (value: unknown): value is string => typeof value === 'string';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function isPage(value: unknown): value is SearchPage {
  if (!isObject(value)) return false;
  const { url, title, description, breadcrumbs, headings, texts } = value;
  return (
    isString(url) &&
    isString(title) &&
    (description === undefined || isString(description)) &&
    Array.isArray(breadcrumbs) &&
    breadcrumbs.every(isString) &&
    Array.isArray(headings) &&
    headings.every((heading) => isObject(heading) && isString(heading.id) && isString(heading.content)) &&
    Array.isArray(texts) &&
    texts.every(
      (text) => isObject(text) && isString(text.content) && (text.heading === undefined || isString(text.heading)),
    )
  );
}

/** Whether a value is records this version of the search box can read: it
 *  could be anything a server sent, so it is looked at before it is used. */
export function isSearchRecords(value: unknown): value is SearchRecords {
  return isObject(value) && value.v === 1 && Array.isArray(value.pages) && value.pages.every(isPage);
}

/**
 * The records as the search engine takes them: just as the index made with
 * the site was given them, page by page, so that the same words find the
 * same results in the same order.
 */
export function indexesOf(records: SearchRecords): AdvancedIndex[] {
  return records.pages.map((page) => ({
    id: page.url,
    url: page.url,
    title: page.title,
    description: page.description,
    breadcrumbs: [...page.breadcrumbs],
    structuredData: {
      headings: page.headings.map(({ id, content }) => ({ id, content })),
      contents: page.texts.map(({ heading, content }) => ({ heading, content })),
    },
  }));
}
