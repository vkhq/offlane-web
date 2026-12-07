'use client';

import { Heading, styles } from '../views';

// The sign-in page's own views, for after the person has signed in.

export function ContinueView({
  who,
  busy,
  onContinue,
  onUseAnother,
}: {
  who: string;
  busy: boolean;
  onContinue: () => void;
  onUseAnother: () => void;
}) {
  return (
    <>
      <Heading>Sign In to Offlane</Heading>
      <p>
        This browser tab is signed in as <strong className="wrap-anywhere">{who}</strong>.
      </p>
      <div className="flex flex-col gap-3">
        <button type="button" className={styles.primary} disabled={busy} onClick={onContinue}>
          Continue
        </button>
        <button type="button" className={styles.secondary} disabled={busy} onClick={onUseAnother}>
          Use Another Account
        </button>
      </div>
    </>
  );
}

export function WorkingView() {
  return (
    <>
      <Heading>Finishing…</Heading>
      <p className={styles.soft}>Getting Offlane ready to open.</p>
    </>
  );
}

export function FailedView({ onRetry }: { onRetry: () => void }) {
  return (
    <>
      <Heading>Couldn&rsquo;t Finish Signing In</Heading>
      <p>Try again. If it keeps happening, go back to Offlane and choose Sign In again.</p>
      <button type="button" className={styles.primary} onClick={onRetry}>
        Try Again
      </button>
    </>
  );
}

export function DoneView({ late, onOpen }: { late: boolean; onOpen: () => void }) {
  return (
    <>
      <Heading>You&rsquo;re Signed In</Heading>
      <p>Your browser will ask to open Offlane. Allow it to finish signing in.</p>
      <button type="button" className={styles.primary} onClick={onOpen}>
        Open Offlane
      </button>
      {late && (
        <p className={styles.message} role="status">
          Offlane didn&rsquo;t open? Make sure it is installed and running, then try again.
        </p>
      )}
    </>
  );
}
