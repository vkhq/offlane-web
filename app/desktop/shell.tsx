'use client';

import { useEffect, useRef, type ReactNode } from 'react';

// The card every page is drawn in, kept free of Firebase so that a page
// needing none of it (the one X comes back to) loads none of it.

const focus =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';
const button = `block w-full cursor-pointer rounded-xl px-4 py-3 font-semibold disabled:cursor-default disabled:opacity-55 ${focus}`;

export const styles = {
  primary: `${button} bg-brand text-white hover:brightness-90 disabled:hover:brightness-100`,
  secondary: `${button} border border-line bg-transparent text-ink hover:border-ink-soft disabled:hover:border-line`,
  provider: `${button} flex items-center justify-center gap-2.5 border`,
  link: `cursor-pointer rounded-sm underline underline-offset-2 disabled:cursor-default disabled:opacity-55 ${focus}`,
  message: 'rounded-xl bg-well px-3 py-2.5 text-sm text-ink',
  soft: 'text-ink-soft',
  small: 'text-sm text-ink-soft',
  focus,
};

/** The card every view sits in, under the name of the app. */
export function Shell({ staging, children }: { staging: boolean; children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 rounded-2xl bg-card p-6 leading-6 shadow-card sm:p-8">
        <div className="flex flex-col gap-3.5">
          <span className="h-1 w-10 rounded-full bg-brand" />
          <p className="flex items-center gap-2 font-bold tracking-wide">
            Offlane
            {staging && (
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-ink">
                Staging
              </span>
            )}
          </p>
        </div>
        <noscript>
          <p>This page needs JavaScript. Turn it on, then reload the page.</p>
        </noscript>
        {children}
      </div>
    </main>
  );
}

/**
 * A view's heading. It takes the focus when its view is shown, so that a
 * screen reader says what changed.
 */
export function Heading({ children }: { children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <h1
      ref={heading}
      tabIndex={-1}
      className="font-serif text-2xl leading-8 font-semibold tracking-tight outline-none"
    >
      {children}
    </h1>
  );
}

/** True when the page is shown inside another page, which it never should be. */
export function isFramed(): boolean {
  try {
    return window.top !== window.self;
  } catch {
    return true;
  }
}
