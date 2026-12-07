'use client';

import {
  linkWithCredential,
  signInWithPopup,
  signOut,
  type Auth,
  type AuthCredential,
  type User,
} from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { addKept, KEPT_FOR_MS, linkStep, type Kept } from './linking';
import { alreadyHasAccount, messageFor } from './messages';
import {
  providerObject,
  refusedCredential,
  type ProviderId,
  type SignInProvider,
} from './providers';

// What the four buttons do on both pages, each opening that provider's own
// window. Nothing is typed: there is no password, and the first sign-in with
// any button makes the account.

export interface SignIn {
  /** What the buttons have to say, or null. */
  readonly message: string | null;
  /**
   * Signs in with a button. It must be called straight from the click: a
   * browser only lets a click open a window while the click is being handled.
   * Answers with the person, or null when nobody was signed in.
   */
  readonly press: (auth: Auth, provider: SignInProvider) => Promise<User | null>;
  /** Signs the tab out, and forgets all that the buttons remembered. */
  readonly signOutOfTab: (auth: Auth) => Promise<void>;
  /** The button the person signed in with in this tab, if they did so here. */
  readonly usedInTab: () => ProviderId | null;
}

export function useSignIn(): SignIn {
  const [message, setMessage] = useState<string | null>(null);

  // A sign-in that was refused because its address already has an account
  // made with another button. It is kept here and nowhere else: never in the
  // browser's storage and never in the address. It is used once, after the
  // next sign-in, and dropped when the person signs out, when the page goes
  // away, and after ten minutes.
  const kept = useRef<Kept<AuthCredential> | null>(null);
  const keptTimer = useRef<number | undefined>(undefined);

  // The button this tab's sign-in was made with, for when the person has to
  // prove once more that the account is theirs.
  const used = useRef<ProviderId | null>(null);

  const forgetKept = useCallback((): void => {
    window.clearTimeout(keptTimer.current);
    kept.current = linkStep(kept.current, { kind: 'forgotten' }).kept;
  }, []);

  useEffect(() => {
    // A page that is put away may be brought back later by the Back button,
    // and must not come back still holding someone's refused sign-in.
    window.addEventListener('pagehide', forgetKept);
    return () => {
      window.removeEventListener('pagehide', forgetKept);
      forgetKept();
    };
  }, [forgetKept]);

  const press = useCallback(
    async (auth: Auth, provider: SignInProvider): Promise<User | null> => {
      setMessage(null);
      let user: User;
      try {
        // Nothing is awaited before this, so the click still counts.
        user = (await signInWithPopup(auth, providerObject(provider))).user;
      } catch (error) {
        const { code, customData } = error as { code?: unknown; customData?: { email?: unknown } };
        if (code !== 'auth/account-exists-with-different-credential') {
          setMessage(messageFor(error));
          return null;
        }
        kept.current = linkStep(kept.current, {
          kind: 'refused',
          provider: provider.id,
          credential: refusedCredential(provider, error),
          email: customData?.email,
          at: Date.now(),
        }).kept;
        // The promise to add the button is only made when it can be kept,
        // and is taken back when the time for keeping it has run out.
        const promise = alreadyHasAccount(kept.current === null ? null : provider.name);
        setMessage(promise);
        window.clearTimeout(keptTimer.current);
        if (kept.current !== null) {
          keptTimer.current = window.setTimeout(() => {
            forgetKept();
            setMessage((shown) => (shown === promise ? alreadyHasAccount(null) : shown));
          }, KEPT_FOR_MS);
        }
        return null;
      }
      used.current = provider.id;
      const step = linkStep(kept.current, { kind: 'signedIn', email: user.email, at: Date.now() });
      forgetKept();
      await addKept(step.toLink, (credential) => linkWithCredential(user, credential));
      return user;
    },
    [forgetKept],
  );

  const signOutOfTab = useCallback(
    async (auth: Auth): Promise<void> => {
      forgetKept();
      used.current = null;
      setMessage(null);
      await signOut(auth);
    },
    [forgetKept],
  );

  const usedInTab = useCallback((): ProviderId | null => used.current, []);

  return { message, press, signOutOfTab, usedInTab };
}
