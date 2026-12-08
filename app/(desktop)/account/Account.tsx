'use client';

import {
  getIdTokenResult,
  OAuthProvider,
  reauthenticateWithPopup,
  revokeAccessToken,
  signInWithCustomToken,
  updateProfile,
  type Auth,
  type User,
  type UserCredential,
} from 'firebase/auth';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore/lite';
import { httpsCallable } from 'firebase/functions';
import { useEffect, useRef, useState } from 'react';
import { NOT_SET_UP } from '../config';
import { messageFor, SOMETHING_WENT_WRONG } from '../messages';
import {
  providerObject,
  PROVIDERS,
  providerToConfirmWith,
  signInMethodsLine,
  type SignInProvider,
} from '../providers';
import { nameFrom } from '../request';
import { NotSetUp, readConfig, startServices, type Services } from '../services';
import { useSignIn } from '../useSignIn';
import { ErrorView, FRAMED, isFramed, LoadingView, NOT_LOADED, Shell, SignInView } from '../views';
import { madeWithX, sameAccount, signsInWithX, WRONG_X_ACCOUNT } from '../x';
import { accountDatabase } from './database';
import { AccountView, DeletedView, DeleteView } from './views';

// The page where a person looks after their account: their name, how they
// sign in, signing this browser out, and deleting the account. It always
// starts by asking them to sign in, because a browser tab keeps no sign-in
// once it is closed.

type View =
  | { kind: 'loading' | 'form' | 'account' | 'delete' | 'deleted' }
  | { kind: 'error'; text: string };

/** What the page shows of one person. */
interface Shown {
  readonly name: string;
  readonly email: string;
  readonly methods: string | null;
  /**
   * True when the account can be signed in to with X: its sign-in was made
   * with X, or it was made with X and later joined by another button.
   */
  readonly x: boolean;
  readonly nameMessage: string | null;
  readonly deleteMessage: string | null;
}

const NOBODY: Shown = {
  name: '',
  email: '',
  methods: null,
  x: false,
  nameMessage: null,
  deleteMessage: null,
};

/** The ids of the ways an account can be signed in to. */
const providersOf = (user: User): string[] =>
  user.providerData.map((provider) => provider.providerId);

async function detailsOf(user: User): Promise<Shown> {
  const x = signsInWithX((await getIdTokenResult(user)).claims) || madeWithX(user.uid);
  return {
    ...NOBODY,
    name: user.displayName ?? '',
    email: user.email ?? 'No email address',
    methods: signInMethodsLine(providersOf(user), x),
    x,
  };
}

/**
 * Tells Apple that Offlane no longer has this person's sign-in, which Apple
 * asks of anyone who deletes an account made with it. The account is deleted
 * whether or not this worked.
 */
async function revokeAppleSignIn(auth: Auth, confirmed: UserCredential): Promise<void> {
  const token = OAuthProvider.credentialFromResult(confirmed)?.accessToken;
  if (token === undefined) return;
  await revokeAccessToken(auth, token).catch(() => undefined);
}

const staging = readConfig()?.staging ?? false;

export function Account() {
  const [view, setView] = useState<View>({ kind: 'loading' });
  const [busy, setBusy] = useState(false);
  // One person's details. They are put back to nothing whenever the person
  // signs out or is deleted, so that none of them stays in the page.
  const [shown, setShown] = useState<Shown>(NOBODY);
  const signIn = useSignIn();
  const services = useRef<Services | null>(null);

  useEffect(() => {
    let here = true;
    const begin = async (): Promise<[View, Shown]> => {
      if (isFramed()) return [{ kind: 'error', text: FRAMED }, NOBODY];
      const started = await startServices();
      services.current = started;
      const user = started.auth.currentUser;
      return user === null
        ? [{ kind: 'form' }, NOBODY]
        : [{ kind: 'account' }, await detailsOf(user)];
    };
    begin()
      .catch((error: unknown): [View, Shown] => [
        { kind: 'error', text: error instanceof NotSetUp ? NOT_SET_UP : NOT_LOADED },
        NOBODY,
      ])
      .then(([first, details]) => {
        if (!here) return;
        setShown(details);
        setView(first);
      });
    return () => {
      here = false;
    };
  }, []);

  /** Runs some work with every control switched off, so it can't start twice. */
  const whileBusy = (work: Promise<void>): void => {
    setBusy(true);
    void work.catch(() => undefined).finally(() => setBusy(false));
  };

  const press = (provider: SignInProvider): void => {
    if (services.current === null) return;
    whileBusy(
      signIn.press(services.current, provider).then(async (user) => {
        if (user === null) return;
        setShown(await detailsOf(user));
        setView({ kind: 'account' });
      }),
    );
  };

  /** The person signed in to this tab, or else back to the buttons. */
  const signedIn = (): { started: Services; user: User } | null => {
    const started = services.current;
    const user = started?.auth.currentUser ?? null;
    if (started === null || user === null) {
      setShown(NOBODY);
      setView({ kind: 'form' });
      return null;
    }
    return { started, user };
  };

  const saveName = async (started: Services, user: User, typed: string | null): Promise<void> => {
    const say = (nameMessage: string | null): void =>
      setShown((details) => ({ ...details, nameMessage }));
    if (typed === null) return say('Enter a name of up to 100 characters.');
    try {
      await updateProfile(user, { displayName: typed });
    } catch (error) {
      return say(messageFor(error));
    }
    try {
      // The desktop app reads the name from the person's profile, which is
      // made the first time they sign in there. The database lets its owner
      // change the name, and only with the server's own time.
      await updateDoc(doc(accountDatabase(started), 'users', user.uid), {
        name: typed,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      const code = (error as { code?: unknown }).code;
      // Someone who has not signed in on a desktop yet has no profile; it
      // will be made with this name when they do.
      if (code !== 'not-found' && code !== 'permission-denied') return say(SOMETHING_WENT_WRONG);
    }
    say('Your name has been saved.');
  };

  const onSaveName = (): void => {
    const current = signedIn();
    if (current === null) return;
    whileBusy(saveName(current.started, current.user, nameFrom(shown.name)));
  };

  const onSignOut = (): void => {
    if (services.current === null) return;
    whileBusy(
      signIn.signOutOfTab(services.current.auth).then(() => {
        setShown(NOBODY);
        setView({ kind: 'form' });
      }),
    );
  };

  /**
   * Signs in with X afresh, for an account that X is on. Answers false,
   * having said why, when it must stop. A fresh sign-in to another account deletes nothing:
   * the tab is signed out of it rather than left signed in to it.
   */
  const confirmWithX = async (
    started: Services,
    user: User,
    provider: SignInProvider | null,
    say: (message: string | null) => void,
  ): Promise<boolean> => {
    // Without X's button on this site there is no window to open.
    if (provider === null || provider.kind !== 'own') {
      say(SOMETHING_WENT_WRONG);
      return false;
    }
    const answer = await signIn.xToken(started, provider);
    if (answer.kind === 'said') {
      say(answer.message);
      return false;
    }
    let fresh: User;
    try {
      fresh = (await signInWithCustomToken(started.auth, answer.token)).user;
    } catch (error) {
      say(messageFor(error));
      return false;
    }
    if (sameAccount(user.uid, fresh.uid)) return true;
    await signIn.signOutOfTab(started.auth, WRONG_X_ACCOUNT).catch(() => undefined);
    setShown(NOBODY);
    setView({ kind: 'form' });
    return false;
  };

  const confirmDelete = async (started: Services, user: User, x: boolean): Promise<void> => {
    const say = (deleteMessage: string | null): void =>
      setShown((details) => ({ ...details, deleteMessage }));
    say(null);
    // Deleting is only allowed just after signing in, so the person signs in
    // once more here, whenever they first opened the page. The window must
    // be opened before anything is awaited, while the click still counts as
    // theirs.
    const provider = providerToConfirmWith(signIn.usedInTab(), {
      ids: providersOf(user),
      withX: x,
      madeWithX: madeWithX(user.uid),
    });
    // An X account with none of the three on it, on a site without X's
    // button, is stopped there: it has no window to open.
    if (provider === null ? x : provider.kind === 'own') {
      if (!(await confirmWithX(started, user, provider, say))) return;
    } else {
      try {
        // An account with none of the buttons has no window to open. It
        // is still let through to the server, which decides for itself
        // whether the sign-in is recent enough.
        if (provider !== null && provider.kind === 'firebase') {
          const confirmed = await reauthenticateWithPopup(user, providerObject(provider));
          if (provider.id === 'apple.com') await revokeAppleSignIn(started.auth, confirmed);
        }
      } catch (error) {
        return say(messageFor(error));
      }
    }
    try {
      await httpsCallable(started.functions, 'deleteAccount')();
    } catch {
      return say("Your account couldn't be deleted. Try again in a moment.");
    }
    // The account is gone, so signing out can only fail to tell the server,
    // and the tab's own sign-in is forgotten either way.
    await signIn.signOutOfTab(started.auth).catch(() => undefined);
    setShown(NOBODY);
    setView({ kind: 'deleted' });
  };

  const onConfirmDelete = (): void => {
    const current = signedIn();
    if (current === null) return;
    whileBusy(confirmDelete(current.started, current.user, shown.x));
  };

  return (
    <Shell staging={staging}>
      {view.kind === 'loading' && <LoadingView />}
      {view.kind === 'error' && <ErrorView text={view.text} />}
      {view.kind === 'form' && (
        <SignInView
          heading="Sign In to Manage Your Account"
          providers={PROVIDERS}
          message={signIn.message}
          busy={busy}
          onPress={press}
        />
      )}
      {view.kind === 'account' && (
        <AccountView
          name={shown.name}
          email={shown.email}
          methods={shown.methods}
          nameMessage={shown.nameMessage}
          busy={busy}
          onName={(name) => setShown((details) => ({ ...details, name }))}
          onSaveName={onSaveName}
          onSignOut={onSignOut}
          onDelete={() => {
            setShown((details) => ({ ...details, deleteMessage: null }));
            setView({ kind: 'delete' });
          }}
        />
      )}
      {view.kind === 'delete' && (
        <DeleteView
          message={shown.deleteMessage}
          busy={busy}
          onConfirm={onConfirmDelete}
          onCancel={() => setView({ kind: 'account' })}
        />
      )}
      {view.kind === 'deleted' && <DeletedView />}
    </Shell>
  );
}
