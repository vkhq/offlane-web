// The pages, driven in a real browser against the emulators: a person presses
// one of the sign-in buttons, the test plays the desktop app's part with the
// link the page opens, and the account page is used and left. In place of a
// provider's own window the Auth emulator shows one of its own, where the
// test says who the provider would have vouched for. The browser is not one
// of the project's packages; where there is none, these tests are skipped
// and the pages are checked by hand.
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { buttonWords, PROVIDERS } from '../../hosting/src/desktop/providers.ts';

interface Page {
  goto(url: string): Promise<unknown>;
  fill(selector: string, value: string): Promise<void>;
  click(selector: string): Promise<void>;
  waitForSelector(selector: string, options?: { state?: 'visible' | 'hidden' }): Promise<unknown>;
  waitForLoadState(state: 'load'): Promise<void>;
  evaluate(script: string): Promise<unknown>;
  isVisible(selector: string): Promise<boolean>;
  isEnabled(selector: string): Promise<boolean>;
  innerText(selector: string): Promise<string>;
  inputValue(selector: string): Promise<string>;
  content(): Promise<string>;
  reload(): Promise<unknown>;
  close(): Promise<void>;
  on(event: 'request', listener: (request: { url(): string }) => void): void;
}
interface Session {
  send(method: string): Promise<unknown>;
  on(event: string, listener: (event: { url: string; frameId: string }) => void): void;
}
interface Context {
  newPage(): Promise<Page>;
  newCDPSession(page: Page): Promise<Session>;
  waitForEvent(event: 'page'): Promise<Page>;
  route(url: RegExp, handler: (route: { abort(): Promise<void> }) => Promise<void>): Promise<void>;
  close(): Promise<void>;
}
interface Browser {
  newContext(): Promise<Context>;
  close(): Promise<void>;
}

const project = process.env.GCLOUD_PROJECT;
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const HOSTING = 'http://localhost:5050';

let browser: Browser | null = null;
try {
  const { chromium } = createRequire(import.meta.url)('playwright') as {
    chromium: { launch(): Promise<Browser> };
  };
  browser = await chromium.launch();
} catch {
  browser = null;
}
const skip = browser === null ? 'no headless browser here' : false;

let context: Context;
// Every address a page asked for, to prove that none is outside this computer.
const requested: string[] = [];

before(async () => {
  if (browser === null) return;
  context = await browser.newContext();
  // The emulator's stand-in for a provider's window dresses itself with a
  // stylesheet, a script and fonts from other sites. It works without them,
  // and the tests don't wait on them. Our own pages ask for none of these.
  await context.route(/^https:\/\/(?:unpkg\.com|fonts\.googleapis\.com)\//, (route) =>
    route.abort(),
  );
});
after(async () => {
  await browser?.close();
});

async function open(path: string): Promise<{ page: Page; links: string[] }> {
  const page = await context.newPage();
  page.on('request', (request) => requested.push(request.url()));
  // The browser can't open `offlane://` here, so the test listens for the
  // page asking it to, which is the moment the real prompt would show.
  const links: string[] = [];
  const session = await context.newCDPSession(page);
  await session.send('Page.enable');
  const { frameTree } = (await session.send('Page.getFrameTree')) as {
    frameTree: { frame: { id: string } };
  };
  // Only the page itself counts. Firebase's own code keeps a hidden frame
  // for talking to a provider's window, and that frame goes nowhere but the
  // Auth emulator.
  session.on('Page.frameRequestedNavigation', (event) => {
    if (event.frameId === frameTree.frame.id) links.push(event.url);
  });
  await page.goto(`${HOSTING}${path}`);
  return { page, links };
}

function newRequest(): { state: string; verifier: string; challenge: string; path: string } {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const path = `/desktop/sign-in?state=${state}&challenge=${challenge}&v=2`;
  return { state, verifier, challenge, path };
}

function newEmail(): string {
  return `person+${randomBytes(6).toString('hex')}@example.com`;
}

/** Presses a button on one of our pages, and returns the window it opens. */
async function press(page: Page, selector: string): Promise<Page> {
  const [window] = await Promise.all([context.waitForEvent('page'), page.click(selector)]);
  // The window's own script runs last, and nothing in it works before then.
  await window.waitForLoadState('load');
  return window;
}

const button = (provider: string): string => `[data-view="form"] [data-provider="${provider}"]`;

/** Presses a sign-in button, and in the window is someone the provider has not seen before. */
async function signInAsNew(
  page: Page,
  provider: string,
  email: string,
  name = '',
  selector = button(provider),
): Promise<void> {
  if (selector === button(provider)) await page.waitForSelector(`${selector}:not([disabled])`);
  const window = await press(page, selector);
  await window.click('#add-account-button');
  await window.fill('#email-input', email);
  if (name !== '') await window.fill('#display-name-input', name);
  await window.click('#sign-in');
}

/**
 * The same, for a provider that doesn't vouch for the address it gives, as
 * GitHub and X do not. The emulator's window always says an address was
 * checked, so the test changes what the window is about to send.
 */
async function signInAsNewUnchecked(page: Page, provider: string, email: string): Promise<void> {
  await page.waitForSelector(`${button(provider)}:not([disabled])`);
  const window = await press(page, button(provider));
  await window.evaluate(
    `window.createFakeClaims = (info) =>
       encodeURIComponent(JSON.stringify({ sub: randomProviderRawId(), email: info.email }))`,
  );
  await window.click('#add-account-button');
  await window.fill('#email-input', email);
  await window.click('#sign-in');
}

/** Presses a button, and in the window picks someone the provider already knows. */
async function signInAsKnown(
  page: Page,
  provider: string,
  email: string,
  selector = button(provider),
): Promise<void> {
  if (selector === button(provider)) await page.waitForSelector(`${selector}:not([disabled])`);
  const window = await press(page, selector);
  await window.click(`.js-reuse-account:has-text("${email}")`);
}

async function waitFor(what: () => boolean | Promise<boolean>, tries = 100): Promise<void> {
  for (let count = 0; count < tries && !(await what()); count += 1) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.ok(await what(), 'waited too long');
}

function postJson(url: string, body: unknown, headers: Record<string, string> = {}) {
  return fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

interface Account {
  localId: string;
  email?: string;
  displayName?: string;
  providerUserInfo?: { providerId: string }[];
}

/** Looks an account up from outside, the way only the project's owner can. */
async function accountOf(email: string): Promise<Account | null> {
  const found = await postJson(
    `${AUTH}/projects/${project}/accounts:lookup`,
    { email: [email] },
    { authorization: 'Bearer owner' },
  );
  assert.equal(found.status, 200);
  const { users } = (await found.json()) as { users?: Account[] };
  return users?.[0] ?? null;
}

async function providersOf(email: string): Promise<string[]> {
  const account = await accountOf(email);
  return (account?.providerUserInfo ?? []).map((info) => info.providerId).toSorted();
}

/** Makes a person with Google without a browser, for a test that starts with one. */
async function googlePerson(email: string): Promise<void> {
  const claims = { sub: randomBytes(8).toString('hex'), email, email_verified: true };
  const made = await postJson(`${AUTH}/accounts:signInWithIdp?key=emulator`, {
    postBody: `id_token=${encodeURIComponent(JSON.stringify(claims))}&providerId=google.com`,
    requestUri: 'http://localhost',
    returnIdpCredential: true,
    returnSecureToken: true,
  });
  assert.equal(made.status, 200);
}

/** The desktop app's request, sent the way it sends it: through Hosting. */
function exchange(body: unknown): Promise<Response> {
  return postJson(`${HOSTING}/api/exchangeDesktopCode`, body);
}

/** Plays the desktop's part with the link a page opened, and says who it signed in. */
async function desktopSignsIn(link: string, state: string, verifier: string): Promise<Account> {
  assert.match(link, /^offlane:\/\/auth\?code=[A-Za-z0-9_-]{43}&state=[A-Za-z0-9_-]{43}$/);
  const handedBack = new URL(link).searchParams;
  assert.equal(handedBack.get('state'), state);
  const code = handedBack.get('code') ?? '';
  // Without the verifier the code is worth nothing…
  const wrong = await exchange({ code, verifier: randomBytes(32).toString('base64url') });
  assert.equal(wrong.status, 400);
  // …and with it, the app is signed in.
  const swapped = await exchange({ code, verifier });
  assert.equal(swapped.status, 200);
  const { customToken } = (await swapped.json()) as { customToken: string };
  const signedIn = await postJson(`${AUTH}/accounts:signInWithCustomToken?key=emulator`, {
    token: customToken,
    returnSecureToken: true,
  });
  assert.equal(signedIn.status, 200);
  const { idToken } = (await signedIn.json()) as { idToken: string };
  const found = await postJson(`${AUTH}/accounts:lookup?key=emulator`, { idToken });
  const { users } = (await found.json()) as { users: Account[] };
  assert.equal(users.length, 1);
  return users[0]!;
}

test('a link the app did not make gets an error and no way to sign in', { skip }, async () => {
  const { state, challenge } = newRequest();
  for (const path of [
    '/desktop/sign-in',
    `/desktop/sign-in?state=${state}&challenge=${challenge}`,
    `/desktop/sign-in?state=${state}&challenge=${challenge}&v=1`,
    `/desktop/sign-in?state=${state}&challenge=${challenge}&v=2&port=49152`,
    `/desktop/sign-in?state=${state.slice(1)}&challenge=${challenge}&v=2`,
  ]) {
    const { page, links } = await open(path);
    await page.waitForSelector('[data-view="error"]:not([hidden])');
    assert.match(await page.innerText('[data-error-text]'), /isn't complete/, path);
    assert.equal(await page.isVisible('[data-view="form"]'), false, path);
    assert.equal(await page.isVisible(button('google.com')), false, path);
    assert.deepEqual(links, [], path);
  }
});

test('the sign-in page shows four buttons and nothing to type in', { skip }, async () => {
  const { page } = await open(newRequest().path);
  await page.waitForSelector('[data-view="form"]:not([hidden])');
  const words = (await page.innerText('[data-view="form"] .providers')).split('\n');
  assert.deepEqual(
    words.map((line) => line.trim()).filter((line) => line !== ''),
    PROVIDERS.map(buttonWords),
  );
  assert.match(await page.innerText('[data-view="form"]'), /New to Offlane\?/);
  assert.equal(await page.evaluate('document.querySelectorAll("input").length'), 0);
});

for (const provider of PROVIDERS) {
  test(
    `Continue with ${provider.name} hands the app a code that signs it in as that person`,
    { skip },
    async () => {
      const { state, verifier, path } = newRequest();
      const email = newEmail();
      const { page, links } = await open(path);
      await signInAsNew(page, provider.id, email, 'Sam Example');
      await page.waitForSelector('[data-view="done"]:not([hidden])');
      await waitFor(() => links.length > 0);
      assert.equal(links.length, 1);
      const link = links[0] ?? '';

      // The code is in the link only: not in the page's text or markup.
      const code = new URL(link).searchParams.get('code') ?? '';
      assert.ok(code !== '' && !(await page.content()).includes(code));
      assert.equal(await page.isVisible('[data-open]'), true);
      assert.equal(await page.isVisible('[data-late]'), false);

      // The button sends the same link again, for a prompt that was dismissed.
      await page.click('[data-open]');
      await waitFor(() => links.length > 1);
      assert.equal(links[1], link);

      // The first sign-in made the account, with what the provider said.
      const desktop = await desktopSignsIn(link, state, verifier);
      assert.equal(desktop.email, email);
      assert.equal(desktop.displayName, 'Sam Example');
      assert.deepEqual(await providersOf(email), [provider.id]);
    },
  );
}

test(
  'when the app did not open, the page says what to do after five seconds',
  { skip },
  async () => {
    const { page } = await open(newRequest().path);
    await signInAsNew(page, 'google.com', newEmail());
    await page.waitForSelector('[data-view="done"]:not([hidden])');
    assert.equal(await page.isVisible('[data-late]'), false);
    await page.waitForSelector('[data-late]:not([hidden])');
    assert.match(await page.innerText('[data-late]'), /Offlane didn't open\?/);
  },
);

test(
  'closing the provider’s window signs nobody in, hands nothing to the app and says nothing',
  { skip },
  async () => {
    const { page, links } = await open(newRequest().path);
    await page.waitForSelector('[data-view="form"]:not([hidden])');
    const window = await press(page, button('github.com'));
    // While the window is open the buttons can't be pressed a second time.
    assert.equal(await page.isEnabled(button('google.com')), false);
    await window.close();
    // The page takes a few seconds to be sure that the window is gone.
    await waitFor(() => page.isEnabled(button('google.com')), 400);
    assert.equal(await page.isVisible('[data-view="form"]'), true);
    assert.equal(await page.isVisible('[data-message]'), false);
    assert.equal(await page.isVisible('[data-view="done"]'), false);
    assert.deepEqual(links, []);
  },
);

test('a reloaded tab asks before it signs the app in again', { skip }, async () => {
  const email = newEmail();
  const { page, links } = await open(newRequest().path);
  await signInAsNew(page, 'google.com', email);
  await page.waitForSelector('[data-view="done"]:not([hidden])');
  await waitFor(() => links.length === 1);

  await page.reload();
  await page.waitForSelector('[data-view="continue"]:not([hidden])');
  assert.equal(await page.innerText('[data-current-user]'), email);
  assert.equal(links.length, 1);

  // Choosing another account signs the tab out, and it stays signed out.
  await page.click('[data-use-another]');
  await page.waitForSelector('[data-view="form"]:not([hidden])');
  assert.ok(!(await page.content()).includes(email));
  await page.reload();
  await page.waitForSelector('[data-view="form"]:not([hidden])');
  assert.equal(links.length, 1);
});

test(
  'a button whose address already has an account is added to it after signing in the old way',
  { skip },
  async () => {
    const email = newEmail();
    await googlePerson(email);
    const { state, verifier, path } = newRequest();
    const { page, links } = await open(path);

    await signInAsNewUnchecked(page, 'apple.com', email);
    await page.waitForSelector('[data-message]:not([hidden])');
    assert.equal(
      await page.innerText('[data-message]'),
      'You already have an Offlane account with that email address. ' +
        'Sign in with the button you used before, and Apple will be added to it.',
    );
    // Nobody is signed in yet, and nothing was added or handed to the app.
    assert.equal(await page.isVisible('[data-view="done"]'), false);
    assert.deepEqual(links, []);
    assert.deepEqual(await providersOf(email), ['google.com']);

    await signInAsKnown(page, 'google.com', email);
    await page.waitForSelector('[data-view="done"]:not([hidden])');
    await waitFor(() => links.length > 0);
    assert.deepEqual(await providersOf(email), ['apple.com', 'google.com']);
    // It is the same one account, and the desktop is signed in to it.
    const account = await accountOf(email);
    const desktop = await desktopSignsIn(links[0] ?? '', state, verifier);
    assert.equal(desktop.localId, account?.localId);
  },
);

test('a button that can’t be added stops nobody from signing in', { skip }, async () => {
  const email = newEmail();
  await googlePerson(email);
  const { state, verifier, path } = newRequest();
  const { page, links } = await open(path);

  // The emulator can't take what GitHub hands over a second time, so the
  // adding fails here, as it may for any reason on a real project.
  await signInAsNewUnchecked(page, 'github.com', email);
  await page.waitForSelector('[data-message]:not([hidden])');
  assert.match(await page.innerText('[data-message]'), /and GitHub will be added to it\.$/);

  await signInAsKnown(page, 'google.com', email);
  await page.waitForSelector('[data-view="done"]:not([hidden])');
  await waitFor(() => links.length > 0);
  assert.deepEqual(await providersOf(email), ['google.com']);
  assert.equal((await desktopSignsIn(links[0] ?? '', state, verifier)).email, email);
});

test(
  'a refused sign-in is forgotten when the page is reloaded or another account is used',
  { skip },
  async () => {
    const email = newEmail();
    const other = newEmail();
    await googlePerson(email);
    await googlePerson(other);
    const { page } = await open(newRequest().path);

    // Reloading the page leaves nothing of the refused sign-in to add.
    await signInAsNewUnchecked(page, 'apple.com', email);
    await page.waitForSelector('[data-message]:not([hidden])');
    await page.reload();
    await page.waitForSelector('[data-view="form"]:not([hidden])');
    assert.equal(await page.isVisible('[data-message]'), false);
    await signInAsKnown(page, 'google.com', email);
    await page.waitForSelector('[data-view="done"]:not([hidden])');
    assert.deepEqual(await providersOf(email), ['google.com']);

    // Nor is it ever added to an account with a different address.
    const second = await open(newRequest().path);
    await signInAsNewUnchecked(second.page, 'apple.com', email);
    await second.page.waitForSelector('[data-message]:not([hidden])');
    await signInAsKnown(second.page, 'google.com', other);
    await second.page.waitForSelector('[data-view="done"]:not([hidden])');
    assert.deepEqual(await providersOf(other), ['google.com']);
    assert.deepEqual(await providersOf(email), ['google.com']);
  },
);

test(
  'the account page shows the account only after signing in, and saves a name',
  { skip },
  async () => {
    const email = newEmail();
    const first = await open(newRequest().path);
    await signInAsNew(first.page, 'github.com', email, 'Sam Example');
    await first.page.waitForSelector('[data-view="done"]:not([hidden])');

    // A new tab starts signed out, though the same browser just signed in.
    const { page } = await open('/desktop/account');
    await page.waitForSelector('[data-view="form"]:not([hidden])');
    // Nothing of the account is shown to a tab that has not signed in.
    assert.equal(await page.isVisible('[data-view="account"]'), false);
    assert.equal(await page.innerText('[data-email]'), '');
    assert.equal(await page.innerText('[data-methods]'), '');

    await signInAsKnown(page, 'github.com', email);
    await page.waitForSelector('[data-view="account"]:not([hidden])');
    assert.equal(await page.innerText('[data-email]'), email);
    assert.equal(await page.innerText('[data-methods]'), 'You sign in with GitHub.');
    assert.equal(await page.inputValue('[data-name-form] input[name="name"]'), 'Sam Example');
    // The name is the one thing that can be typed, and nothing asks for a password.
    assert.equal(await page.evaluate('document.querySelectorAll("input").length'), 1);
    assert.doesNotMatch(await page.innerText('[data-view="account"]'), /password|verif/i);

    await page.fill('[data-name-form] input[name="name"]', '  Sam Q. Example ');
    await page.click('[data-name-form] button');
    await page.waitForSelector('[data-name-message]:not([hidden])');
    assert.equal(await page.innerText('[data-name-message]'), 'Your name has been saved.');
    assert.equal((await accountOf(email))?.displayName, 'Sam Q. Example');

    // Signing out leaves the tab with nothing: a reload asks to sign in again.
    await page.click('[data-sign-out]');
    await page.waitForSelector('[data-view="form"]:not([hidden])');
    // Nothing of the person stays in the parts of the page that are hidden.
    assert.equal(await page.inputValue('[data-name-form] input[name="name"]'), '');
    assert.doesNotMatch(await page.content(), /Sam Q\. Example|person\+/);
    await page.reload();
    await page.waitForSelector('[data-view="form"]:not([hidden])');
    assert.equal(await page.isVisible('[data-view="account"]'), false);
  },
);

test('deleting asks the person to sign in once more, and only they can', { skip }, async () => {
  const email = newEmail();
  const someoneElse = newEmail();
  await googlePerson(someoneElse);
  const { page } = await open('/desktop/account');
  await signInAsNew(page, 'google.com', email);
  await page.waitForSelector('[data-view="account"]:not([hidden])');
  assert.equal(await page.innerText('[data-methods]'), 'You sign in with Google.');

  await page.click('[data-delete]');
  await page.waitForSelector('[data-view="delete"]:not([hidden])');
  assert.match(
    await page.innerText('[data-view="delete"]'),
    /You'll be asked to sign in once more, so we know it's you\./,
  );
  assert.equal(await page.evaluate('document.querySelectorAll("input").length'), 1);
  assert.equal(await page.isVisible('[data-name-form] input'), false);

  // Cancelling goes back, and deletes nothing.
  await page.click('[data-cancel-delete]');
  await page.waitForSelector('[data-view="account"]:not([hidden])');
  assert.equal((await accountOf(email))?.email, email);

  // Signing in as somebody else in the window proves nothing, and deletes
  // neither account.
  await page.click('[data-delete]');
  await signInAsKnown(page, 'google.com', someoneElse, '[data-confirm-delete]');
  await page.waitForSelector('[data-delete-message]:not([hidden])');
  assert.equal(
    await page.innerText('[data-delete-message]'),
    "That isn't the account you are signed in to.",
  );
  assert.equal(await page.isVisible('[data-view="deleted"]'), false);
  assert.equal((await accountOf(email))?.email, email);
  assert.equal((await accountOf(someoneElse))?.email, someoneElse);

  // Signing in as themselves does, and the tab is left signed out.
  await signInAsKnown(page, 'google.com', email, '[data-confirm-delete]');
  await page.waitForSelector('[data-view="deleted"]:not([hidden])');
  assert.equal(await accountOf(email), null);
  assert.equal((await accountOf(someoneElse))?.email, someoneElse);
  assert.ok(!(await page.content()).includes(email));
  await page.reload();
  await page.waitForSelector('[data-view="form"]:not([hidden])');
});

test(
  'an account made with Apple is deleted though Apple can’t be told here',
  { skip },
  async () => {
    const email = newEmail();
    const { page } = await open('/desktop/account');
    await signInAsNew(page, 'apple.com', email);
    await page.waitForSelector('[data-view="account"]:not([hidden])');
    assert.equal(await page.innerText('[data-methods]'), 'You sign in with Apple.');

    // The emulator has no Apple to take the sign-in back from. That step
    // fails, and the account is deleted all the same.
    await page.click('[data-delete]');
    await signInAsKnown(page, 'apple.com', email, '[data-confirm-delete]');
    await page.waitForSelector('[data-view="deleted"]:not([hidden])');
    assert.equal(await accountOf(email), null);
  },
);

test(
  'the pages asked for nothing outside this computer but Firebase’s own script',
  { skip },
  () => {
    // The link that opens the app is the one thing a page may ask for that is
    // not an address at all. It holds a code, so it is counted and never printed.
    const elsewhere = requested.filter((address) => !address.startsWith('offlane://auth?'));
    assert.ok(elsewhere.length > 0);
    assert.ok(elsewhere.length < requested.length);
    // Opening a provider's window makes Firebase's own code fetch the script
    // it talks to that window with. Nothing else leaves this computer's emulators.
    const firebase = elsewhere.filter((address) => address.startsWith('https://apis.google.com/'));
    assert.ok(firebase.length > 0);
    for (const address of elsewhere) {
      if (firebase.includes(address)) continue;
      assert.match(
        address,
        /^http:\/\/(?:localhost|127\.0\.0\.1):(?:5050|9099|5001|8080)\//,
        address,
      );
    }
  },
);
