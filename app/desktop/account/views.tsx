'use client';

import { NAME_MAX } from '../request';
import { Heading, styles } from '../views';

// The account page's own views, for a person who has signed in.

export function AccountView({
  name,
  email,
  methods,
  nameMessage,
  busy,
  onName,
  onSaveName,
  onSignOut,
  onDelete,
}: {
  name: string;
  email: string;
  /** The line saying which buttons the person signs in with, or null. */
  methods: string | null;
  nameMessage: string | null;
  busy: boolean;
  onName: (typed: string) => void;
  onSaveName: () => void;
  onSignOut: () => void;
  onDelete: () => void;
}) {
  return (
    <>
      <Heading>Your Offlane Account</Heading>
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          onSaveName();
        }}
      >
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Name
          <input
            name="name"
            type="text"
            autoComplete="name"
            maxLength={NAME_MAX}
            value={name}
            disabled={busy}
            onChange={(event) => onName(event.target.value)}
            className={`w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-base font-normal text-ink disabled:opacity-55 ${styles.focus}`}
          />
        </label>
        {nameMessage !== null && (
          <p className={styles.message} role="status">
            {nameMessage}
          </p>
        )}
        <button type="submit" className={styles.secondary} disabled={busy}>
          Save Name
        </button>
      </form>

      <div className="flex flex-col gap-1 border-t border-line pt-5">
        <p className="text-sm font-semibold">Email Address</p>
        <p className="wrap-anywhere">{email}</p>
        {methods !== null && <p className={styles.small}>{methods}</p>}
      </div>

      <div className="flex flex-col items-start gap-3 border-t border-line pt-5">
        <button type="button" className={styles.secondary} disabled={busy} onClick={onSignOut}>
          Sign Out of This Browser
        </button>
        <p className={styles.small}>
          Offlane on your Mac stays signed in until you sign out there.
        </p>
        <button
          type="button"
          className={`${styles.link} text-red-700 dark:text-red-400`}
          disabled={busy}
          onClick={onDelete}
        >
          Delete Account…
        </button>
      </div>
    </>
  );
}

export function DeleteView({
  message,
  busy,
  onConfirm,
  onCancel,
}: {
  message: string | null;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <>
      <Heading>Delete Your Account?</Heading>
      <p>
        This removes your Offlane account and everything kept with it. It can&rsquo;t be undone.
        Offlane&rsquo;s tools keep working without an account.
      </p>
      <p>You&rsquo;ll be asked to sign in once more, so we know it&rsquo;s you.</p>
      {message !== null && (
        <p className={styles.message} role="alert">
          {message}
        </p>
      )}
      <div className="flex flex-col gap-3">
        <button type="button" className={styles.primary} disabled={busy} onClick={onConfirm}>
          Delete Account
        </button>
        <button type="button" className={styles.secondary} disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </>
  );
}

export function DeletedView() {
  return (
    <>
      <Heading>Your Account Is Deleted</Heading>
      <p>You can close this page.</p>
    </>
  );
}
