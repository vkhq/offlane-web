import { httpsCallable } from 'firebase/functions';
import { codeStillGood, handBackLink, signInRequestFrom } from './request.ts';
import { startServices } from './services.ts';
import { signOutOfTab, wireSignInButtons } from './signInButtons.ts';
import { fail, find, FRAMED, isFramed, NOT_LOADED, show, whileBusy } from './views.ts';

// The page the desktop app opens in the person's browser to sign them in.
// Once they have signed in, it asks for a one-time code and sends the browser
// to a link that opens the app with it. The code is only ever part of that
// link: it is never written into the page.

// How long the page waits for the browser to leave for the app before it
// says what to do when the app didn't open.
const LATE_AFTER_MS = 5000;

async function start(): Promise<void> {
  if (isFramed()) return fail(FRAMED);
  const request = signInRequestFrom(window.location.search);
  if (request === null) {
    return fail("This sign-in link isn't complete. Go back to Offlane and choose Sign In again.");
  }

  const { state, challenge } = request;

  const { auth, functions } = await startServices();
  const createDesktopCode = httpsCallable<{ challenge: string }, { code?: unknown }>(
    functions,
    'createDesktopCode',
  );

  const late = find('[data-late]');
  // The link that opens the app, and when its code was made. They are kept
  // only here, in the page's memory, for the Open Offlane button.
  let link: string | null = null;
  let issuedAt = 0;
  let lateTimer: number | undefined;
  let leftPage = false;

  // When the browser hands over to the app (or shows its own question about
  // doing so), the page loses the focus. If it never does, the app most
  // likely didn't open.
  const noteLeft = (): void => {
    leftPage = true;
  };
  window.addEventListener('blur', noteLeft);
  window.addEventListener('pagehide', noteLeft);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') noteLeft();
  });

  function openApp(target: string): void {
    leftPage = false;
    window.clearTimeout(lateTimer);
    lateTimer = window.setTimeout(() => {
      if (!leftPage) late.hidden = false;
    }, LATE_AFTER_MS);
    window.location.href = target;
  }

  async function handBack(): Promise<void> {
    show('working');
    link = null;
    try {
      const { data } = await createDesktopCode({ challenge });
      link = handBackLink(data.code, state);
    } catch {
      // Why it failed is not said, here or by the function.
      link = null;
    }
    if (link === null) return show('failed');
    issuedAt = Date.now();
    late.hidden = true;
    show('done');
    openApp(link);
  }

  find('[data-open]').addEventListener('click', () => {
    // A code that is still good is sent again at once, while the click still
    // counts as the person's own act. An old one is replaced first.
    if (link !== null && codeStillGood(issuedAt, Date.now())) openApp(link);
    else void handBack();
  });
  find('[data-retry]').addEventListener('click', () => void handBack());

  wireSignInButtons(auth, handBack);

  const continueView = find('[data-view="continue"]');
  find('[data-continue]').addEventListener('click', () => void handBack());
  find('[data-use-another]').addEventListener('click', () => {
    void whileBusy(continueView, async () => {
      await signOutOfTab(auth);
      // The view is only hidden, so the person's address is taken out of it.
      find('[data-current-user]').textContent = '';
      show('form');
    });
  });

  // A tab that is already signed in (the page was reloaded) asks before it
  // signs the app in as that person, so it never happens unseen.
  const user = auth.currentUser;
  if (user === null) return show('form');
  find('[data-current-user]').textContent = user.email ?? user.displayName ?? 'this account';
  show('continue');
}

start().catch(() => fail(NOT_LOADED));
