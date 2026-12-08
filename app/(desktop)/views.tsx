'use client';

import type { ReactNode } from 'react';
import { AppleMark, GitHubMark, GoogleMark, XMark } from './marks';
import { buttonWords, type ProviderId, type SignInProvider } from './providers';
import { Heading, styles } from './shell';

export { Heading, isFramed, Shell, styles } from './shell';

// What both pages are drawn with. A page shows one view at a time, and a view
// that is not shown is not in the page at all, so nothing of one person stays
// behind in a part that is only hidden. Text is only ever given as text.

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
  x: XMark,
};

const plain = 'border-line bg-canvas text-ink hover:border-ink-soft disabled:hover:border-line';
// Apple asks for its button in black and white only: black where the page is
// light, white where it is dark.
const apple = 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black';

/** The buttons that sign a person in, the same on both pages. */
export function SignInView({
  heading,
  providers,
  message,
  busy,
  onPress,
}: {
  heading: string;
  /** The buttons, in order: the site's own list. */
  providers: readonly SignInProvider[];
  message: string | null;
  busy: boolean;
  onPress: (provider: SignInProvider) => void;
}) {
  return (
    <>
      <Heading>{heading}</Heading>
      <div className="flex flex-col gap-3">
        {providers.map((provider) => {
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

export const FRAMED = "This page can't be shown inside another page.";
export const NOT_LOADED = "The page couldn't load. Check your connection, then reload it.";
