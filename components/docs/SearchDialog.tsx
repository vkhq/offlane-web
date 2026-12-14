'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { experimental_useSearch as useSearch } from 'fumadocs-core/search/client';
import {
  SearchDialog as Dialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
} from 'fumadocs-ui/components/dialog/search';
import type { SharedProps } from 'fumadocs-ui/contexts/search';
import { openEngine } from '@/lib/docs/search/connect';
import { createSearchIndex, type SearchIndex, type SearchState } from '@/lib/docs/search/store';

// The docs' search box. Its index is built in the reader's browser from the
// records at /docs/search, fetched when the box is first opened, so that
// what a reader types never leaves the page. The box says when the index is
// still being got ready, and when it couldn't be, with a way to try again.

/** Where the records are. Never under /api, which the site passes to
 *  another server. */
const RECORDS = '/docs/search';

/** One index for the page, however often the box is opened. */
let shared: SearchIndex | undefined;
const index = () => (shared ??= createSearchIndex(() => openEngine(RECORDS)));

/** The line under the box while the index isn't ready; nothing once it is.
 *  Kept apart from the box so that it can be drawn in a test. */
export function SearchStatus({ state, onRetry }: { state: SearchState; onRetry: () => void }) {
  if (state.status === 'loading') {
    return (
      <p role="status" className="border-b border-line px-3 py-2 text-sm text-ink-soft">
        Getting the search ready…
      </p>
    );
  }
  if (state.status === 'failed') {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-3 py-2 text-sm text-ink">
        <span className="min-w-0 flex-1">
          The search couldn’t be loaded. <span className="text-ink-soft">{state.message}</span>
        </span>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md border border-line bg-card px-2.5 py-1 text-sm font-medium text-ink transition-colors hover:border-ink-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          Try again
        </button>
      </div>
    );
  }
  return null;
}

export function SearchDialog({ open, onOpenChange }: SharedProps) {
  const searchIndex = index();
  const state = useSyncExternalStore(searchIndex.subscribe, searchIndex.getState, searchIndex.getState);

  // The records are fetched the first time the box opens, not with the page:
  // most readers never search.
  useEffect(() => {
    if (open) searchIndex.load();
  }, [open, searchIndex]);

  // A new function each time the state changes makes the box search again,
  // so that what was typed while the index loaded is answered once it has,
  // and the failure is shown at once when it couldn't be.
  const run = useCallback(
    (query: string) =>
      state.status === 'failed' ? Promise.reject(new Error(state.message)) : searchIndex.search(query),
    [searchIndex, state],
  );
  const search = useSearch(run);

  return (
    <Dialog open={open} onOpenChange={onOpenChange} {...search}>
      <SearchDialogOverlay />
      <SearchDialogContent>
        <SearchDialogHeader>
          <SearchDialogIcon />
          <SearchDialogInput />
          <SearchDialogClose />
        </SearchDialogHeader>
        <SearchStatus state={state} onRetry={searchIndex.retry} />
        <SearchDialogList />
      </SearchDialogContent>
    </Dialog>
  );
}
