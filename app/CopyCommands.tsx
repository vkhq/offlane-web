'use client';

import { useState, useSyncExternalStore } from 'react';

// The Homebrew commands, with a button that copies them. The commands are
// drawn by the server, so they are there to read and select with JavaScript
// off; the button is the only part that needs it, so it is only shown once
// the page is running in the browser, rather than sit there doing nothing.
// What it says after a click is also put in a live region, so that a screen
// reader hears that the commands were copied.

/** Nothing to listen to: whether the page is running in the browser never
 *  changes once it is. */
function subscribe(): () => void {
  return () => {};
}

type Status = 'idle' | 'copied' | 'failed';

const LABEL: Readonly<Record<Status, string>> = {
  idle: 'Copy',
  copied: 'Copied',
  failed: 'Couldn’t copy',
};

const SPOKEN: Readonly<Record<Status, string>> = {
  idle: '',
  copied: 'The commands have been copied.',
  failed: 'The commands couldn’t be copied. Select them and copy them yourself.',
};

export function CopyCommands({ commands }: { readonly commands: string }) {
  const running = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [status, setStatus] = useState<Status>('idle');

  async function copy() {
    try {
      await navigator.clipboard.writeText(commands);
      setStatus('copied');
    } catch {
      // The clipboard can be refused, such as on a page that isn't secure.
      setStatus('failed');
    }
  }

  return (
    <div className="rounded-2xl border border-hairline bg-card">
      {/* The button has a bar of its own above the commands, so that it never
          covers the end of a long one on a narrow screen. */}
      <div className="flex min-h-14 items-center justify-between gap-4 border-b border-hairline py-1.5 pr-2 pl-5">
        <span className="text-sm text-ink-soft">Terminal</span>
        {running && (
          <button
            type="button"
            onClick={copy}
            onBlur={() => setStatus('idle')}
            className="inline-flex min-h-11 min-w-20 items-center justify-center rounded-xl border border-line bg-canvas px-4 text-sm font-medium text-ink transition-colors hover:bg-well focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
          >
            {LABEL[status]}
          </button>
        )}
      </div>
      <pre className="overflow-x-auto px-5 py-4 font-mono text-sm leading-7 text-ink sm:text-[0.9375rem]">
        <code>{commands}</code>
      </pre>
      <p aria-live="polite" className="sr-only">
        {SPOKEN[status]}
      </p>
    </div>
  );
}
