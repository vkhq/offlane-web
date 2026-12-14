import type { SortedResult } from 'fumadocs-core/search';
import { initAdvancedSearch } from 'fumadocs-core/search/server';
import { titlesFirst } from './order';
import { indexesOf, isSearchRecords } from './records';

// The search itself, which runs in the reader's browser: in a worker where
// there can be one, so that building the index (a quarter of a second on a
// fast Mac, longer on a phone) never holds up the page. It is the engine the
// site's own index was made with, given the same records; what it finds is
// then put in the order in order.ts.

/** Lines asked of the engine: more than are listed, so that a page whose
 *  title answers is among them even when many others mention the words. */
const ASKED = 400;

/** Something that answers searches. */
export interface Engine {
  search(query: string): Promise<SortedResult[]>;
}

/** Fetches the records and builds the index from them. The error says what
 *  went wrong in words a reader could pass on, after the search box's own
 *  ‘The search couldn’t be loaded.’ */
export async function buildEngine(from: string, fetcher: typeof fetch = fetch): Promise<Engine> {
  let response: Response;
  try {
    response = await fetcher(from);
  } catch {
    throw new Error('Check the connection.');
  }
  if (!response.ok) throw new Error(`The server answered ${response.status}.`);
  const records: unknown = await response.json().catch(() => undefined);
  if (!isSearchRecords(records)) throw new Error('What came back can’t be read. Reload the page.');
  const server = initAdvancedSearch({ indexes: indexesOf(records) });
  // The index is built the first time it is asked; asking now, with
  // nothing, builds it before the reader's first search rather than during.
  await server.search('');
  return { search: async (query) => titlesFirst(await server.search(query, { limit: ASKED }), query) };
}
