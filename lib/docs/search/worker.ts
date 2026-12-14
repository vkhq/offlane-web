import { buildEngine, type Engine } from './engine';
import type { FromWorker, ToWorker } from './protocol';

// The search's worker: it fetches the records, builds the index and answers
// searches, all off the page's own thread, so typing and scrolling never
// wait for it. See engine.ts.

/** The little of a worker's global scope that is used here. The project's
 *  types are the page's, in which `self` is a window. */
interface WorkerScope {
  postMessage(message: FromWorker): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<ToWorker>) => void): void;
}

const scope = globalThis as unknown as WorkerScope;
let engine: Promise<Engine> | undefined;

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

scope.addEventListener('message', ({ data }) => {
  if (data.type === 'load') {
    engine ??= buildEngine(data.from);
    engine.then(
      () => scope.postMessage({ type: 'ready' }),
      (error: unknown) => scope.postMessage({ type: 'failed', message: messageOf(error) }),
    );
    return;
  }
  const { id, query } = data;
  if (!engine) {
    scope.postMessage({ type: 'error', id, message: 'The search isn’t ready.' });
    return;
  }
  engine
    .then((ready) => ready.search(query))
    .then(
      (results) => scope.postMessage({ type: 'results', id, results }),
      (error: unknown) => scope.postMessage({ type: 'error', id, message: messageOf(error) }),
    );
});
