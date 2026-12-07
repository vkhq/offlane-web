import {
  linkWithCredential,
  signInWithPopup,
  signOut,
  type Auth,
  type AuthCredential,
  type User,
} from 'firebase/auth';
import { addKept, KEPT_FOR_MS, linkStep, type Kept } from './linking.ts';
import { alreadyHasAccount, messageFor } from './messages.ts';
import {
  PROVIDERS,
  providerObject,
  refusedCredential,
  type ProviderId,
  type SignInProvider,
} from './providers.ts';
import { find, say, whileBusy } from './views.ts';

// The four buttons both pages use to sign a person in, each opening that
// provider's own window. Nothing is typed here: there is no password, and the
// first sign-in with any button makes the account. The buttons themselves are
// the `form` view in each page's HTML.

// A sign-in that was refused because its address already has an account made
// with another button. It is kept here and nowhere else: never in the
// browser's storage and never in the address. It is used once, after the next
// sign-in, and dropped when the person signs out, when the page goes away,
// and after ten minutes.
let kept: Kept<AuthCredential> | null = null;
let keptTimer: number | undefined;

// The button this tab's sign-in was made with, for when the person has to
// prove once more that the account is theirs.
let usedInTab: ProviderId | null = null;

/** The button the person signed in with in this tab, if they did so here. */
export function providerUsedInTab(): ProviderId | null {
  return usedInTab;
}

function forgetKept(): void {
  window.clearTimeout(keptTimer);
  kept = linkStep(kept, { kind: 'forgotten' }).kept;
}

/**
 * Signs the tab out, and forgets all that the buttons remembered. Both pages
 * sign out through here, so that nothing of one person's sign-in is still in
 * memory when the next one starts.
 */
export async function signOutOfTab(auth: Auth): Promise<void> {
  forgetKept();
  usedInTab = null;
  await signOut(auth);
}

/**
 * Wires the buttons up. `signedIn` is called once a person has signed in;
 * what happens next is the page's own business.
 */
export function wireSignInButtons(auth: Auth, signedIn: (user: User) => Promise<void>): void {
  const view = find('[data-view="form"]');
  const message = find('[data-message]', view);

  async function signIn(provider: SignInProvider): Promise<void> {
    say(message, null);
    let user: User;
    try {
      // Nothing is awaited before this: a browser only lets a click open a
      // window while the click is still being handled.
      user = (await signInWithPopup(auth, providerObject(provider))).user;
    } catch (error) {
      const { code, customData } = error as { code?: unknown; customData?: { email?: unknown } };
      if (code !== 'auth/account-exists-with-different-credential') {
        say(message, messageFor(error));
        return;
      }
      kept = linkStep(kept, {
        kind: 'refused',
        provider: provider.id,
        credential: refusedCredential(provider, error),
        email: customData?.email,
        at: Date.now(),
      }).kept;
      // The promise to add the button is only made when it can be kept, and
      // is taken back when the time for keeping it has run out.
      const promise = alreadyHasAccount(kept === null ? null : provider.name);
      say(message, promise);
      window.clearTimeout(keptTimer);
      if (kept !== null) {
        keptTimer = window.setTimeout(() => {
          forgetKept();
          if (message.textContent === promise) say(message, alreadyHasAccount(null));
        }, KEPT_FOR_MS);
      }
      return;
    }
    usedInTab = provider.id;
    const step = linkStep(kept, { kind: 'signedIn', email: user.email, at: Date.now() });
    forgetKept();
    await addKept(step.toLink, (credential) => linkWithCredential(user, credential));
    await signedIn(user);
  }

  for (const provider of PROVIDERS) {
    find(`[data-provider="${provider.id}"]`, view).addEventListener('click', () => {
      void whileBusy(view, () => signIn(provider));
    });
  }

  // A page that is put away may be brought back later by the Back button,
  // and must not come back still holding someone's refused sign-in.
  window.addEventListener('pagehide', forgetKept);
}
