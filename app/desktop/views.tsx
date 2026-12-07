'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { AppleMark, GitHubMark, GoogleMark, XMark } from './marks';
import { buttonWords, PROVIDERS, type ProviderId, type SignInProvider } from './providers';

// What both pages are drawn with. A page shows one view at a time, and a view
// that is not shown is not in the page at all, so nothing of one person stays
// behind in a part that is only hidden. Text is only ever given as text.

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

export function LoadingView() {
  return <p className={styles.soft}>Loading…</p>;
}

export function ErrorView({ text }: { text: string }) {
  return (
    <>
      <Heading>Something Went Wrong</Heading>
      <p role="alert">{text}</p>
    </>
  );
}

const MARKS: Readonly<Record<ProviderId, () => ReactNode>> = {
  'google.com': GoogleMark,
  'apple.com': AppleMark,
  'github.com': GitHubMark,
  'twitter.com': XMark,
};

const plain = 'border-line bg-canvas text-ink hover:border-ink-soft disabled:hover:border-line';
// Apple asks for its button in black and white only: black where the page is
// light, white where it is dark.
const apple = 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black';

/** The four buttons that sign a person in, the same on both pages. */
export function SignInView({
  heading,
  message,
  busy,
  onPress,
}: {
  heading: string;
  message: string | null;
  busy: boolean;
  onPress: (provider: SignInProvider) => void;
}) {
  return (
    <>
      <Heading>{heading}</Heading>
      <div className="flex flex-col gap-3">
        {PROVIDERS.map((provider) => {
          const Mark = MARKS[provider.id];
          return (
            <button
              key={provider.id}
              type="button"
              data-provider={provider.id}
              className={`${styles.provider} ${provider.id === 'apple.com' ? apple : plain}`}
              disabled={busy}
              onClick={() => onPress(provider)}
            >
              <Mark />
              <span>{buttonWords(provider)}</span>
            </button>
          );
        })}
      </div>
      {message !== null && (
        <p className={styles.message} role="alert">
          {message}
        </p>
      )}
      <p className={styles.small}>
        New to Offlane? Your account is made the first time you sign in.
      </p>
    </>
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

export const FRAMED = "This page can't be shown inside another page.";
export const NOT_LOADED = "The page couldn't load. Check your connection, then reload it.";
