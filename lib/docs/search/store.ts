import type { SortedResult } from 'fumadocs-core/search';
import type { Engine } from './engine';

// The search's state in the page: whether its index is being got ready, is
// ready, or couldn't be, so that the search box can say which; and the one
// place searches go through. The index is loaded once, when the search is
// first opened, and loaded again only when the reader asks to try again.

export type SearchState =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | { readonly status: 'ready' }
  | { readonly status: 'failed'; readonly message: string };

export interface SearchIndex {
  /** What the search box shows; the same object until the state changes. */
  getState(): SearchState;
  /** Calls `listener` whenever the state changes; gives the way to stop. */
  subscribe(listener: () => void): () => void;
  /** Starts loading the index, the first time only: after it couldn't be,
   *  it is loaded again by retry, so that the box keeps saying why until the
   *  reader asks. */
  load(): void;
  /** Loads the index again after it couldn't be. */
  retry(): void;
  /** Searches, once the index is ready. While it can't be, the search fails
   *  at once rather than wait, so the box says so straight away. */
  search(query: string): Promise<SortedResult[]>;
}

/** A message for an error of any kind, for the reader. */
function messageOf(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Something went wrong while getting it ready.';
}

/**
 * The search's state, around a way to build the engine. Building happens at
 * most once at a time: a second call to load while the first is under way
 * waits for the same one.
 */
export function createSearchIndex(build: () => Promise<Engine>): SearchIndex {
  let state: SearchState = { status: 'idle' };
  let engine: Promise<Engine> | undefined;
  const listeners = new Set<() => void>();

  const set = (next: SearchState) => {
    state = next;
    for (const listener of listeners) listener();
  };

  const start = (): Promise<Engine> => {
    if (engine && state.status !== 'failed') return engine;
    set({ status: 'loading' });
    const building = build();
    engine = building;
    building.then(
      () => {
        if (engine === building) set({ status: 'ready' });
      },
      (error: unknown) => {
        if (engine === building) set({ status: 'failed', message: messageOf(error) });
      },
    );
    return building;
  };

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    load() {
      if (state.status === 'idle') void start().catch(() => undefined);
    },
    retry() {
      if (state.status === 'failed') void start().catch(() => undefined);
    },
    async search(query) {
      if (state.status === 'failed') throw new Error(state.message);
      return (await start()).search(query);
    },
  };
}
