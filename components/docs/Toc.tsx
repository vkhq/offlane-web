'use client';

import { useEffect, useState, type ReactNode } from 'react';

// The sections of the page, in the column on its right, with the one being
// read marked. The section being read is the last whose heading has passed
// the line just under the sticky header; at the very end of the page it is
// the last one, however short.

export interface TocEntry {
  readonly title: ReactNode;
  /** The heading's address on the page, such as #turn-it-on. */
  readonly url: string;
  /** 2 for a section, 3 for a part of one. */
  readonly depth: number;
}

/** How far below the top of the window a heading counts as reached: the
 *  header's height and a little more. */
const LINE = 96;

function useCurrent(entries: readonly TocEntry[]): string | null {
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const headings = entries
      .map(({ url }) => document.getElementById(decodeURIComponent(url.slice(1))))
      .filter((heading): heading is HTMLElement => heading !== null);
    if (headings.length === 0) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let found = headings[0];
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top <= LINE) found = heading;
      }
      setCurrent(`#${(end ? headings[headings.length - 1] : found).id}`);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [entries]);

  return current;
}

export function Toc({ entries }: { entries: readonly TocEntry[] }) {
  const current = useCurrent(entries);

  return (
    <nav aria-labelledby="toc-title" className="text-[0.8125rem]">
      <p id="toc-title" className="mb-3 text-xs font-medium text-ink-soft">
        On this page
      </p>
      <ul className="flex flex-col border-l border-hairline">
        {entries.map((entry) => (
          <li key={entry.url}>
            <a
              href={entry.url}
              aria-current={entry.url === current ? 'location' : undefined}
              className={`docs-toc-link ${entry.depth > 2 ? 'pl-6' : 'pl-3'}`}
            >
              {entry.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The same list, folded, at the top of the page on a screen too narrow
 *  for the column. */
export function TocFolded({ entries }: { entries: readonly TocEntry[] }) {
  return (
    <details className="group/toc mb-10 rounded-xl border border-hairline bg-card xl:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium text-ink-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink [&::-webkit-details-marker]:hidden">
        On this page
        <span aria-hidden="true" className="transition-transform group-open/toc:rotate-90 motion-reduce:transition-none">
          ›
        </span>
      </summary>
      <ul className="flex flex-col gap-1 px-4 pb-3 text-sm">
        {entries.map((entry) => (
          <li key={entry.url} className={entry.depth > 2 ? 'pl-4' : undefined}>
            <a href={entry.url} className="block py-1 text-ink-soft hover:text-ink">
              {entry.title}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
