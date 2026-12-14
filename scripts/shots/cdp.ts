// A small client for the Chrome DevTools Protocol, which the app answers on
// a local port when started with --remote-debugging-port. It is all the
// runner needs: finding the app's pages, running script in them, pressing
// keys and taking pictures. It uses Node's own WebSocket, so the runner
// needs no browser library.

interface Target {
  id: string;
  type: string;
  url: string;
  webSocketDebuggerUrl?: string;
}

interface Reply {
  id?: number;
  result?: unknown;
  error?: { message: string };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** One page of the app, talked to over its own WebSocket. */
export class Page {
  private next = 1;
  private readonly waiting = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  private readonly listeners = new Map<string, ((params: unknown) => void)[]>();

  private readonly socket: WebSocket;
  readonly url: string;

  // Fields are set by hand rather than as constructor parameters, since
  // Node runs this file by dropping its types, and can't drop those.
  private constructor(socket: WebSocket, url: string) {
    this.socket = socket;
    this.url = url;
    socket.addEventListener('message', (event) => {
      const reply = JSON.parse(String(event.data)) as Reply & { method?: string; params?: unknown };
      if (reply.id === undefined) {
        // An event the page sent of its own accord.
        if (reply.method) for (const listener of this.listeners.get(reply.method) ?? []) listener(reply.params);
        return;
      }
      const call = this.waiting.get(reply.id);
      if (!call) return;
      this.waiting.delete(reply.id);
      if (reply.error) call.reject(new Error(reply.error.message));
      else call.resolve(reply.result);
    });
    // A page that goes away fails what is waiting on it, rather than
    // leaving it waiting for ever.
    socket.addEventListener('close', () => {
      for (const call of this.waiting.values()) call.reject(new Error('the page closed'));
      this.waiting.clear();
    });
  }

  static async open(target: Target): Promise<Page> {
    if (!target.webSocketDebuggerUrl) throw new Error(`${target.url} can't be debugged`);
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise<void>((resolve, reject) => {
      socket.addEventListener('open', () => resolve(), { once: true });
      socket.addEventListener('error', () => reject(new Error(`couldn't connect to ${target.url}`)), { once: true });
    });
    return new Page(socket, target.url);
  }

  /** Sends one command, failing if no answer comes within the time given. */
  send<T = unknown>(method: string, params: object = {}, timeout = 30_000): Promise<T> {
    const id = this.next++;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiting.delete(id);
        reject(new Error(`${method} got no answer in ${timeout / 1000} s`));
      }, timeout);
      this.waiting.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value as T);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  /**
   * Runs a function in the page with one argument and returns what it
   * returns, which must survive JSON. The function is sent as its source,
   * so it can't use anything from outside itself.
   */
  async evaluate<A, R>(fn: (arg: A) => R | Promise<R>, arg: A): Promise<R> {
    const expression = `(${fn.toString()})(${JSON.stringify(arg)})`;
    const answer = await this.send<{
      result: { value?: R };
      exceptionDetails?: { text: string; exception?: { description?: string } };
    }>('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (answer.exceptionDetails) {
      const { text, exception } = answer.exceptionDetails;
      throw new Error((exception?.description ?? text).split('\n')[0]);
    }
    return answer.result.value as R;
  }

  /** Calls `listener` with each event of the kind named, once its domain is enabled. */
  on(method: string, listener: (params: unknown) => void): void {
    this.listeners.set(method, [...(this.listeners.get(method) ?? []), listener]);
  }

  close(): void {
    this.socket.close();
  }
}

/** The app's pages as the debugging port lists them. */
export async function listTargets(port: number): Promise<Target[]> {
  const response = await fetch(`http://127.0.0.1:${port}/json/list`);
  if (!response.ok) throw new Error(`the debugging port answered ${response.status}`);
  return ((await response.json()) as Target[]).filter((target) => target.type === 'page');
}

/** Waits until the debugging port answers, for up to the time given. */
export async function waitForPort(port: number, timeout: number): Promise<void> {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try {
      await listTargets(port);
      return;
    } catch {
      await sleep(500);
    }
  }
  throw new Error(`nothing answered on port ${port} in ${timeout / 1000} s`);
}
