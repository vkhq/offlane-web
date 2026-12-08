'use client';

import {
  linkWithCredential,
  signInWithCustomToken,
  signInWithPopup,
  signOut,
  type Auth,
  type AuthCredential,
  type User,
} from 'firebase/auth';
import { httpsCallable, type Functions } from 'firebase/functions';
import { useCallback, useEffect, useRef, useState } from 'react';
import { addKept, KEPT_FOR_MS, linkStep, type Kept } from './linking';
import { alreadyHasAccount, messageFor, SOMETHING_WENT_WRONG } from './messages';
import {
  providerObject,
  refusedCredential,
  type ProviderId,
  type SignInProvider,
} from './providers';
import {
  authorizeAddress,
  makeSecrets,
  X_WINDOW,
  X_WINDOW_CHECK_MS,
  xCallbackAddress,
  xFailure,
  xStep,
  type XEvent,
  type XOutcome,
  type XPress,
} from './x';

// What the four buttons do on both pages, each opening that provider's own
// window. Nothing is typed: there is no password, and the first sign-in with
// any button makes the account.

/** What a press needs of the page's services. */
export interface PressServices {
  readonly auth: Auth;
  readonly functions: Functions;
}

/** What X's window ended with: a sign-in token, or what to say (null for nothing). */
export type XToken = { kind: 'token'; token: string } | { kind: 'said'; message: string | null };

export interface SignIn {
  /** What the buttons have to say, or null. */
  readonly message: string | null;
  /**
   * Signs in with a button. It must be called straight from the click: a
   * browser only lets a click open a window while the click is being handled.
   * Answers with the person, or null when nobody was signed in.
   */
  readonly press: (services: PressServices, provider: SignInProvider) => Promise<User | null>;
  /**
   * Opens X's window and swaps what it gives for a sign-in token, without
   * signing in with it. Like `press`, it must be called straight from the click.
   */
  readonly xToken: (
    services: PressServices,
    provider: SignInProvider & { kind: 'own' },
  ) => Promise<XToken>;
  /** Signs the tab out, forgets all that the buttons remembered, and says `saying`. */
  readonly signOutOfTab: (auth: Auth, saying?: string | null) => Promise<void>;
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

  // Ends the press of X's button that is waiting, if there is one. Its state
  // and verifier live only inside that press, and go with it.
  const endX = useRef<(() => void) | null>(null);

  const forgetKept = useCallback((): void => {
    window.clearTimeout(keptTimer.current);
    kept.current = linkStep(kept.current, { kind: 'forgotten' }).kept;
  }, []);

  const forgetAll = useCallback((): void => {
    forgetKept();
    endX.current?.();
  }, [forgetKept]);

  useEffect(() => {
    // A page that is put away may be brought back later by the Back button,
    // and must not come back still holding someone's refused sign-in, or a
    // press of X's button.
    window.addEventListener('pagehide', forgetAll);
    return () => {
      window.removeEventListener('pagehide', forgetAll);
      forgetAll();
    };
  }, [forgetAll]);

  /** Waits for X's window to answer this press, or to be closed. */
  const waitForX = useCallback(
    (popup: Window, clientId: string): Promise<XOutcome> =>
      new Promise((resolve) => {
        let press: XPress<Window> | null = null;
        let over = false;
        let closedOnce = false;

        const finish = (outcome: XOutcome): void => {
          over = true;
          press = null;
          window.removeEventListener('message', onMessage);
          window.clearInterval(timer);
          if (endX.current === end) endX.current = null;
          resolve(outcome);
        };
        const apply = (event: XEvent): void => {
          if (over) return;
          // Before the press has its state, only its end can count.
          if (press === null) {
            if (event.kind !== 'message') finish({ kind: 'cancelled' });
            return;
          }
          const step = xStep(press, event);
          press = step.press;
          if (step.outcome.kind !== 'ignored') finish(step.outcome);
        };
        const onMessage = (event: MessageEvent): void =>
          apply({
            kind: 'message',
            origin: event.origin,
            ownOrigin: window.location.origin,
            source: event.source,
            data: event.data,
          });
        const end = (): void => {
          if (!popup.closed) popup.close();
          apply({ kind: 'ended' });
        };

        endX.current?.();
        endX.current = end;
        window.addEventListener('message', onMessage);
        // The window posts and then closes itself. It must be seen closed
        // twice in a row, so that its last message is always read first.
        const timer = window.setInterval(() => {
          if (!popup.closed) closedOnce = false;
          else if (closedOnce) apply({ kind: 'closed' });
          else closedOnce = true;
        }, X_WINDOW_CHECK_MS);

        makeSecrets()
          .then(({ state, verifier, challenge }) => {
            if (over) return;
            press = { state, verifier, window: popup };
            popup.location.href = authorizeAddress({
              clientId,
              origin: window.location.origin,
              state,
              challenge,
            });
          })
          .catch(() => {
            if (!over) finish({ kind: 'failed' });
          });
      }),
    [],
  );

  const xToken = useCallback(
    async (
      services: PressServices,
      provider: SignInProvider & { kind: 'own' },
    ): Promise<XToken> => {
      // Nothing is awaited before this, so the click still counts.
      const popup = window.open('about:blank', X_WINDOW.name, X_WINDOW.features);
      if (popup === null) {
        return { kind: 'said', message: messageFor({ code: 'auth/popup-blocked' }) };
      }
      const outcome = await waitForX(popup, provider.clientId);
      if (outcome.kind === 'cancelled' || outcome.kind === 'ignored') {
        return { kind: 'said', message: null };
      }
      if (outcome.kind === 'failed') return { kind: 'said', message: SOMETHING_WENT_WRONG };
      try {
        const signInWithX = httpsCallable<
          { code: string; verifier: string; redirectUri: string },
          { token?: unknown }
        >(services.functions, 'signInWithX');
        const { data } = await signInWithX({
          code: outcome.code,
          verifier: outcome.verifier,
          redirectUri: xCallbackAddress(window.location.origin),
        });
        if (typeof data.token !== 'string' || data.token === '') {
          return { kind: 'said', message: SOMETHING_WENT_WRONG };
        }
        return { kind: 'token', token: data.token };
      } catch (error) {
        return { kind: 'said', message: xFailure(error) };
      }
    },
    [waitForX],
  );

  const press = useCallback(
    async (services: PressServices, provider: SignInProvider): Promise<User | null> => {
      setMessage(null);
      let user: User;
      if (provider.kind === 'own') {
        const answer = await xToken(services, provider);
        if (answer.kind === 'said') {
          setMessage(answer.message);
          return null;
        }
        try {
          user = (await signInWithCustomToken(services.auth, answer.token)).user;
        } catch (error) {
          setMessage(messageFor(error));
          return null;
        }
      } else {
        try {
          // Nothing is awaited before this, so the click still counts.
          user = (await signInWithPopup(services.auth, providerObject(provider))).user;
        } catch (error) {
          const { code, customData } = error as {
            code?: unknown;
            customData?: { email?: unknown };
          };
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
      }
      used.current = provider.id;
      // A sign-in with X spends what was kept and adds none of it.
      const step = linkStep(kept.current, {
        kind: 'signedIn',
        provider: provider.id,
        email: user.email,
        at: Date.now(),
      });
      forgetKept();
      await addKept(step.toLink, (credential) => linkWithCredential(user, credential));
      return user;
    },
    [forgetKept, xToken],
  );

  const signOutOfTab = useCallback(
    async (auth: Auth, saying: string | null = null): Promise<void> => {
      forgetAll();
      used.current = null;
      setMessage(null);
      await signOut(auth);
      setMessage(saying);
    },
    [forgetAll],
  );

  const usedInTab = useCallback((): ProviderId | null => used.current, []);

  return { message, press, xToken, signOutOfTab, usedInTab };
}
