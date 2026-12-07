import {
  OAuthProvider,
  reauthenticateWithPopup,
  revokeAccessToken,
  updateProfile,
  type Auth,
  type User,
  type UserCredential,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  doc,
  getFirestore,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore/lite';
import { httpsCallable } from 'firebase/functions';
import { FIRESTORE_PORT } from './emulators.ts';
import { messageFor, SOMETHING_WENT_WRONG } from './messages.ts';
import { providerObject, providerToConfirmWith, signInMethodsLine } from './providers.ts';
import { nameFrom } from './request.ts';
import { startServices } from './services.ts';
import { providerUsedInTab, signOutOfTab, wireSignInButtons } from './signInButtons.ts';
import { fail, find, FRAMED, isFramed, NOT_LOADED, say, show, whileBusy } from './views.ts';

// The page where a person looks after their account: their name, how they
// sign in, signing this browser out, and deleting the account. It always
// starts by asking them to sign in, because a browser tab keeps no sign-in
// once it is closed.

/** The ids of the ways an account can be signed in to. */
const providersOf = (user: User): string[] =>
  user.providerData.map((provider) => provider.providerId);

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

async function start(): Promise<void> {
  if (isFramed()) return fail(FRAMED);

  const { app, auth, functions, emulator } = await startServices();
  const database = getFirestore(app);
  if (emulator !== null) connectFirestoreEmulator(database, emulator, FIRESTORE_PORT);
  const deleteAccount = httpsCallable(functions, 'deleteAccount');

  const accountView = find('[data-view="account"]');
  const nameForm = find<HTMLFormElement>('[data-name-form]');
  const name = find<HTMLInputElement>('input[name="name"]', nameForm);
  const nameMessage = find('[data-name-message]');
  const deleteView = find('[data-view="delete"]');
  const deleteMessage = find('[data-delete-message]');

  async function showAccount(user: User): Promise<void> {
    name.value = user.displayName ?? '';
    find('[data-email]').textContent = user.email ?? 'No email address';
    say(find('[data-methods]'), signInMethodsLine(providersOf(user)));
    say(nameMessage, null);
    say(deleteMessage, null);
    show('account');
  }

  /**
   * Takes one person's details off the page. The views are only hidden, not
   * removed, so without this the last person's name and address would stay
   * in the page after they had signed out.
   */
  function clearAccount(): void {
    name.value = '';
    find('[data-email]').textContent = '';
    for (const line of [find('[data-methods]'), nameMessage, deleteMessage]) say(line, null);
  }

  nameForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const user = auth.currentUser;
    if (user === null) return show('form');
    void whileBusy(accountView, async () => {
      const typed = nameFrom(name.value);
      if (typed === null) {
        say(nameMessage, 'Enter a name of up to 100 characters.');
        return;
      }
      try {
        await updateProfile(user, { displayName: typed });
      } catch (error) {
        say(nameMessage, messageFor(error));
        return;
      }
      try {
        // The desktop app reads the name from the person's profile, which is
        // made the first time they sign in there. The database lets its
        // owner change the name, and only with the server's own time.
        await updateDoc(doc(database, 'users', user.uid), {
          name: typed,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        const code = (error as { code?: unknown }).code;
        // Someone who has not signed in on a desktop yet has no profile; it
        // will be made with this name when they do.
        if (code !== 'not-found' && code !== 'permission-denied') {
          say(nameMessage, SOMETHING_WENT_WRONG);
          return;
        }
      }
      say(nameMessage, 'Your name has been saved.');
    });
  });

  find('[data-sign-out]').addEventListener('click', () => {
    void whileBusy(accountView, async () => {
      await signOutOfTab(auth);
      clearAccount();
      show('form');
    });
  });

  find('[data-delete]').addEventListener('click', () => {
    say(deleteMessage, null);
    show('delete');
  });

  find('[data-cancel-delete]').addEventListener('click', () => show('account'));

  find('[data-confirm-delete]').addEventListener('click', () => {
    const user = auth.currentUser;
    if (user === null) return show('form');
    void whileBusy(deleteView, async () => {
      say(deleteMessage, null);
      // Deleting is only allowed just after signing in, so the person signs
      // in once more here, whenever they first opened the page. The window
      // must be opened before anything is awaited, while the click still
      // counts as theirs.
      const provider = providerToConfirmWith(providerUsedInTab(), providersOf(user));
      try {
        // An account with none of the four buttons has no window to open. It
        // is still let through to the server, which decides for itself
        // whether the sign-in is recent enough.
        if (provider !== null) {
          const confirmed = await reauthenticateWithPopup(user, providerObject(provider));
          if (provider.id === 'apple.com') await revokeAppleSignIn(auth, confirmed);
        }
      } catch (error) {
        say(deleteMessage, messageFor(error));
        return;
      }
      try {
        await deleteAccount();
      } catch {
        say(deleteMessage, "Your account couldn't be deleted. Try again in a moment.");
        return;
      }
      // The account is gone, so signing out can only fail to tell the server,
      // and the tab's own sign-in is forgotten either way.
      await signOutOfTab(auth).catch(() => undefined);
      clearAccount();
      show('deleted');
    });
  });

  wireSignInButtons(auth, showAccount);

  const user = auth.currentUser;
  if (user === null) return show('form');
  await showAccount(user);
}

start().catch(() => fail(NOT_LOADED));
