'use client';

import { httpsCallable } from 'firebase/functions';
import { useCallback, useEffect, useRef, useState } from 'react';
import { NOT_SET_UP } from '../config';
import { PROVIDERS, type SignInProvider } from '../providers';
import { codeStillGood, handBackLink, signInRequestFrom, type SignInRequest } from '../request';
import { NotSetUp, readConfig, startServices, type Services } from '../services';
import { useSignIn } from '../useSignIn';
import { ErrorView, FRAMED, isFramed, LoadingView, NOT_LOADED, Shell, SignInView } from '../views';
import { ContinueView, DoneView, FailedView, WorkingView } from './views';

// The page the desktop app opens in the person's browser to sign them in.
// Once they have signed in, it asks for a one-time code and sends the browser
// to a link that opens the app with it. The code is only ever part of that
// link: it is never written into the page.

// How long the page waits for the browser to leave for the app before it
// says what to do when the app didn't open.
const LATE_AFTER_MS = 5000;

const INCOMPLETE = "This sign-in link isn't complete. Go back to Offlane and choose Sign In again.";

type View =
  | { kind: 'loading' | 'form' | 'working' | 'failed' | 'done' }
  | { kind: 'error'; text: string }
  | { kind: 'continue'; who: string };

/** What the page holds once it has started, in its memory only. */
interface Started {
  readonly services: Services;
  readonly request: SignInRequest;
}

const staging = readConfig()?.staging ?? false;

export function SignIn() {
  const [view, setView] = useState<View>({ kind: 'loading' });
  const [busy, setBusy] = useState(false);
  const [late, setLate] = useState(false);
  const signIn = useSignIn();

  const started = useRef<Started | null>(null);
  // The link that opens the app, and when its code was made. They are kept
  // only here, for the Open Offlane button.
  const link = useRef<string | null>(null);
  const issuedAt = useRef(0);
  const lateTimer = useRef<number | undefined>(undefined);
  const leftPage = useRef(false);
  const shown = useRef(false);

  useEffect(() => {
    shown.current = true;
    const begin = async (): Promise<View> => {
      if (isFramed()) return { kind: 'error', text: FRAMED };
      // The address is read once, before anything else is started. A link
      // the app did not make gets no further than this.
      const request = signInRequestFrom(window.location.search);
      if (request === null) return { kind: 'error', text: INCOMPLETE };
      const services = await startServices();
      started.current = { services, request };
      // A tab that is already signed in (the page was reloaded) asks before
      // it signs the app in as that person, so it never happens unseen.
      const user = services.auth.currentUser;
      if (user === null) return { kind: 'form' };
      return { kind: 'continue', who: user.email ?? user.displayName ?? 'this account' };
    };
    begin()
      .catch(
        (error: unknown): View => ({
          kind: 'error',
          text: error instanceof NotSetUp ? NOT_SET_UP : NOT_LOADED,
        }),
      )
      .then((first) => {
        if (shown.current) setView(first);
      });

    // When the browser hands over to the app (or shows its own question
    // about doing so), the page loses the focus. If it never does, the app
    // most likely didn't open.
    const noteLeft = (): void => {
      leftPage.current = true;
    };
    const noteHidden = (): void => {
      if (document.visibilityState === 'hidden') noteLeft();
    };
    window.addEventListener('blur', noteLeft);
    window.addEventListener('pagehide', noteLeft);
    document.addEventListener('visibilitychange', noteHidden);
    return () => {
      shown.current = false;
      window.removeEventListener('blur', noteLeft);
      window.removeEventListener('pagehide', noteLeft);
      document.removeEventListener('visibilitychange', noteHidden);
      window.clearTimeout(lateTimer.current);
      link.current = null;
    };
  }, []);

  const openApp = useCallback((target: string): void => {
    leftPage.current = false;
    window.clearTimeout(lateTimer.current);
    lateTimer.current = window.setTimeout(() => {
      if (!leftPage.current) setLate(true);
    }, LATE_AFTER_MS);
    window.location.assign(target);
  }, []);

  const handBack = useCallback(async (): Promise<void> => {
    if (started.current === null) return;
    const { services, request } = started.current;
    setView({ kind: 'working' });
    link.current = null;
    let made: string | null = null;
    try {
      const createDesktopCode = httpsCallable<{ challenge: string }, { code?: unknown }>(
        services.functions,
        'createDesktopCode',
      );
      const { data } = await createDesktopCode({ challenge: request.challenge });
      made = handBackLink(data.code, request.state);
    } catch {
      // Why it failed is not said, here or by the function.
      made = null;
    }
    // A page that has been left hands nothing to anyone.
    if (!shown.current) return;
    if (made === null) return setView({ kind: 'failed' });
    link.current = made;
    issuedAt.current = Date.now();
    setLate(false);
    setView({ kind: 'done' });
    openApp(made);
  }, [openApp]);

  const press = (provider: SignInProvider): void => {
    if (started.current === null) return;
    setBusy(true);
    void signIn
      .press(started.current.services, provider)
      .then((user) => (user === null ? undefined : handBack()))
      .finally(() => setBusy(false));
  };

  const useAnother = (): void => {
    if (started.current === null) return;
    setBusy(true);
    void signIn
      .signOutOfTab(started.current.services.auth)
      // The person's address goes with the view that showed it.
      .then(() => setView({ kind: 'form' }))
      .catch(() => undefined)
      .finally(() => setBusy(false));
  };

  const open = (): void => {
    // A code that is still good is sent again at once, while the click still
    // counts as the person's own act. An old one is replaced first.
    if (link.current !== null && codeStillGood(issuedAt.current, Date.now())) openApp(link.current);
    else void handBack();
  };

  return (
    <Shell staging={staging}>
      {view.kind === 'loading' && <LoadingView />}
      {view.kind === 'error' && <ErrorView text={view.text} />}
      {view.kind === 'form' && (
        <SignInView
          heading="Sign In to Offlane"
          providers={PROVIDERS}
          message={signIn.message}
          busy={busy}
          onPress={press}
        />
      )}
      {view.kind === 'continue' && (
        <ContinueView
          who={view.who}
          busy={busy}
          onContinue={() => void handBack()}
          onUseAnother={useAnother}
        />
      )}
      {view.kind === 'working' && <WorkingView />}
      {view.kind === 'failed' && <FailedView onRetry={() => void handBack()} />}
      {view.kind === 'done' && <DoneView late={late} onOpen={open} />}
    </Shell>
  );
}
