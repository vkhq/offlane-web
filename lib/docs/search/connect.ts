import type { SortedResult } from 'fumadocs-core/search';
import type { Engine } from './engine';
import type { FromWorker, ToWorker } from './protocol';

// The page's side of the search's worker: the engine, as the page sees it,
// whose searches are answered by the worker. Where a browser can't start a
// worker, the index is built on the page itself, in a moment when the page
// has nothing else to do.

/** The little of a Worker that is used here, so that tests can stand in. */
export interface WorkerLike {
  postMessage(message: ToWorker): void;
  addEventListener(type: 'message', listener: (event: { data: FromWorker }) => void): void;
  addEventListener(type: 'error', listener: (event: { preventDefault(): void }) => void): void;
  terminate(): void;
}

const STOPPED = 'It stopped working. Try again, or reload the page.';

/** An engine whose index is built, and searched, in a worker. Ready once the
 *  worker says so; if it can't be, the worker is stopped. */
export function engineInWorker(from: string, worker: WorkerLike): Promise<Engine> {
  return new Promise((resolve, reject) => {
    let ready = false;
    let nextId = 0;
    const waiting = new Map<number, { resolve(results: SortedResult[]): void; reject(error: Error): void }>();

    const fail = (message: string) => {
      if (!ready) {
        worker.terminate();
        reject(new Error(message));
        return;
      }
      for (const search of waiting.values()) search.reject(new Error(message));
      waiting.clear();
    };

    worker.addEventListener('message', ({ data }) => {
      if (data.type === 'ready') {
        ready = true;
        resolve({
          search: (query) =>
            new Promise((resolveSearch, rejectSearch) => {
              const id = nextId++;
              waiting.set(id, { resolve: resolveSearch, reject: rejectSearch });
              worker.postMessage({ type: 'search', id, query });
            }),
        });
      } else if (data.type === 'failed') {
        fail(data.message);
      } else {
        const search = waiting.get(data.id);
        waiting.delete(data.id);
        if (data.type === 'results') search?.resolve(data.results);
        else search?.reject(new Error(data.message));
      }
    });
    // A worker whose script couldn't be fetched, or that has thrown.
    worker.addEventListener('error', (event) => {
      event.preventDefault();
      fail(STOPPED);
    });
    worker.postMessage({ type: 'load', from });
  });
}

/** Waits for a moment when the page is idle, or a little while where a
 *  browser can't tell. */
function idle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => resolve(), { timeout: 1000 });
    else setTimeout(resolve, 50);
  });
}

/** An engine built on the page, for a browser with no workers. */
async function engineHere(from: string): Promise<Engine> {
  const [{ buildEngine }] = await Promise.all([import('./engine'), idle()]);
  return buildEngine(from);
}

/** The engine for the docs' search: in a worker wherever there can be one. */
export function openEngine(from: string): Promise<Engine> {
  if (typeof Worker === 'undefined') return engineHere(from);
  let worker: Worker;
  try {
    // Written out in full here, as the bundler looks for this very form to
    // build the worker's script beside the page's.
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'docs-search' });
  } catch {
    return engineHere(from);
  }
  return engineInWorker(from, worker as unknown as WorkerLike);
}
