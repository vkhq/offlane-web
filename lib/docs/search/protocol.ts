import type { SortedResult } from 'fumadocs-core/search';

// The messages between the page and the search's worker. The worker is
// started for one index: it is told where to fetch the records once, and
// after that only asked to search.

export type ToWorker =
  | { readonly type: 'load'; readonly from: string }
  | { readonly type: 'search'; readonly id: number; readonly query: string };

export type FromWorker =
  | { readonly type: 'ready' }
  | { readonly type: 'failed'; readonly message: string }
  | { readonly type: 'results'; readonly id: number; readonly results: SortedResult[] }
  | { readonly type: 'error'; readonly id: number; readonly message: string };
