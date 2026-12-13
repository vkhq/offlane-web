'use client';

import { useEffect, useRef, useState } from 'react';
import { CopyIcon } from './icons';

// The Copy Page button beside a page's title: it copies the page as Markdown,
// the same text as /docs/<name>.md, to paste into a chat or a note, and says
// that it has. The Markdown is fetched as the button is pressed; Safari only
// lets a page write to the clipboard during the press itself, so the fetch is
// handed to the clipboard as a promise where the browser takes one.

type State = 'idle' | 'copied' | 'failed';

const WORDS: Record<State, string> = {
  idle: 'Copy Page',
  copied: 'Copied',
  failed: 'Couldn’t Copy',
};

async function copy(url: string): Promise<void> {
  const text = fetch(url).then((response) => {
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    return response.text();
  });
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    const blob = text.then((value) => new Blob([value], { type: 'text/plain' }));
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
    return;
  }
  await navigator.clipboard.writeText(await text);
}

export function CopyPage({ markdown }: { markdown: string }) {
  const [state, setState] = useState<State>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const press = () => {
    clearTimeout(timer.current);
    copy(markdown).then(
      () => setState('copied'),
      () => setState('failed'),
    );
    timer.current = setTimeout(() => setState('idle'), 2500);
  };

  return (
    <button
      type="button"
      onClick={press}
      title="Copy this page as Markdown"
      className="mt-1.5 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line px-2.5 text-[0.8125rem] font-medium text-ink-soft transition-colors hover:bg-line/40 hover:text-ink sm:mt-2.5"
    >
      <CopyIcon />
      <span aria-live="polite" className={state === 'idle' ? 'max-sm:sr-only' : undefined}>
        {WORDS[state]}
      </span>
    </button>
  );
}
