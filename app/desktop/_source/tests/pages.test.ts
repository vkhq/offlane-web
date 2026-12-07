// What the pages are made of, read from the source and from the build: they
// carry no config and no other site's script, they never load Analytics, and
// they look for the emulators only where firebase.json puts them.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import {
  AUTH_PORT,
  emulatorHost,
  FIRESTORE_PORT,
  FUNCTIONS_PORT,
  HOSTING_PORT,
} from '../../hosting/src/desktop/emulators.ts';
import { buttonWords, PROVIDERS } from '../../hosting/src/desktop/providers.ts';

const root = new URL('../../', import.meta.url);
const pages = ['sign-in', 'account'];

async function read(path: string): Promise<string> {
  return readFile(new URL(path, root), 'utf8');
}

test('the pages look for the emulators on the ports firebase.json gives them', async () => {
  const { emulators } = JSON.parse(await read('firebase.json'));
  assert.equal(String(emulators.hosting.port), HOSTING_PORT);
  assert.equal(emulators.auth.port, AUTH_PORT);
  assert.equal(emulators.functions.port, FUNCTIONS_PORT);
  assert.equal(emulators.firestore.port, FIRESTORE_PORT);
});

test('only a page served by the Hosting emulator talks to the emulators', () => {
  assert.equal(emulatorHost({ hostname: 'localhost', port: '5050' }), 'localhost');
  assert.equal(emulatorHost({ hostname: '127.0.0.1', port: '5050' }), '127.0.0.1');
  for (const location of [
    { hostname: 'offlane-staging.web.app', port: '' },
    { hostname: 'offlane-73431.web.app', port: '' },
    { hostname: 'offlane-73431.web.app', port: '5050' },
    { hostname: 'localhost.example.com', port: '5050' },
    { hostname: 'localhost', port: '' },
    { hostname: 'localhost', port: '8080' },
    { hostname: '', port: '5050' },
  ]) {
    assert.equal(emulatorHost(location), null, JSON.stringify(location));
  }
});

test('each page loads only its own stylesheet and script, and holds no code of its own', async () => {
  for (const page of pages) {
    const html = await read(`hosting/public/desktop/${page}.html`);
    // Nothing is fetched from another site: no address with a host in it.
    assert.doesNotMatch(html, /(?:https?:)?\/\//, page);
    const scripts = [...html.matchAll(/<script\b[^>]*>/g)].map((match) => match[0]);
    assert.deepEqual(scripts, [`<script type="module" src="/assets/desktop/${page}.js">`], page);
    assert.doesNotMatch(html, /<script\b[^>]*>[^<]+<\/script>/, page);
    assert.doesNotMatch(html, /\son[a-z]+\s*=/i, page);
    assert.doesNotMatch(html, /<(?:iframe|object|embed|img)\b/i, page);
    const sheets = [...html.matchAll(/<link\b[^>]*>/g)].map((match) => match[0]);
    assert.deepEqual(sheets, ['<link rel="stylesheet" href="/desktop/desktop.css" />'], page);
    // The page is never to be listed by a search engine.
    assert.match(html, /<meta name="robots" content="noindex" \/>/, page);
  }
});

/** The view a page shows to someone who has not signed in. */
function signInView(html: string): string {
  const view = /<section data-view="form" hidden>([\s\S]*?)<\/section>/.exec(html)?.[1];
  assert.ok(view !== undefined);
  return view;
}

test('both pages sign people in with the same four buttons, in order', async () => {
  const views: string[] = [];
  for (const page of pages) {
    const view = signInView(await read(`hosting/public/desktop/${page}.html`));
    const buttons = [...view.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)];
    assert.deepEqual(
      buttons.map((button) => /data-provider="([^"]*)"/.exec(button[1] ?? '')?.[1]),
      PROVIDERS.map((provider) => provider.id),
      page,
    );
    for (const [index, button] of buttons.entries()) {
      const inside = button[2] ?? '';
      // The words a person reads, once the mark is taken away.
      const words = inside.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '');
      assert.equal(words.trim(), buttonWords(PROVIDERS[index]!), page);
      // Each has one mark, drawn in the page and passed over by a screen reader.
      const marks = [...inside.matchAll(/<svg\b[^>]*>/g)].map((mark) => mark[0]);
      assert.equal(marks.length, 1, page);
      assert.match(marks[0] ?? '', /aria-hidden="true"/, page);
    }
    assert.match(
      view.replace(/\s+/g, ' '),
      /New to Offlane\? Your account is made the first time you sign in\./,
      page,
    );
    // Without its heading, which says what the page is for.
    views.push(view.replace(/<h1\b[\s\S]*?<\/h1>/, ''));
  }
  assert.equal(views[0], views[1]);
  assert.match(await read('hosting/public/desktop/sign-in.html'), />Sign In to Offlane</);
  assert.match(
    await read('hosting/public/desktop/account.html'),
    />Sign In to Manage Your Account</,
  );
});

test('neither page asks for a password or an email address', async () => {
  for (const page of pages) {
    const html = await read(`hosting/public/desktop/${page}.html`);
    const inputs = [...html.matchAll(/<input\b[^>]*>/g)].map((input) => input[0]);
    // The one thing typed anywhere is the name on the account page.
    const expected =
      page === 'account'
        ? ['<input name="name" type="text" autocomplete="name" maxlength="100" />']
        : [];
    assert.deepEqual(inputs, expected, page);
    assert.doesNotMatch(html, /type\s*=\s*["']?(?:password|email)/i, page);
    assert.doesNotMatch(html, /<(?:textarea|select)\b/i, page);
    assert.doesNotMatch(html, /password|verif|create account/i, page);
  }
});

test('the source has nothing left that signs in with a password or sends an email', async () => {
  const folder = new URL('hosting/src/', root);
  const names = (await readdir(folder, { recursive: true })).filter((name) => name.endsWith('.ts'));
  assert.ok(names.length > 5);
  for (const name of names) {
    const source = await readFile(new URL(name, folder), 'utf8');
    assert.doesNotMatch(
      source,
      /signInWithEmailAndPassword|createUserWithEmailAndPassword|sendPasswordResetEmail|sendEmailVerification|updatePassword|EmailAuthProvider|signInWithEmailLink|sendSignInLinkToEmail|signInAnonymously/,
      name,
    );
  }
});

test('a refused sign-in is kept in memory only, never in storage or the address', async () => {
  const folder = new URL('hosting/src/desktop/', root);
  for (const name of await readdir(folder)) {
    const source = await readFile(new URL(name, folder), 'utf8');
    assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|document\.cookie/, name);
    assert.doesNotMatch(
      source,
      /history\.(?:pushState|replaceState)|location\.(?:hash|search)\s*=/,
      name,
    );
  }
});

test('the look is the brand colour, the system font, and light and dark', async () => {
  const css = await read('hosting/public/desktop/desktop.css');
  assert.match(css, /--brand: #e5432a;/);
  assert.match(css, /system-ui/);
  assert.match(css, /prefers-color-scheme: dark/);
  assert.doesNotMatch(css, /url\(|@import|@font-face/);
});

test('the source never writes markup, and never imports Analytics or a project config', async () => {
  const folder = new URL('hosting/src/desktop/', root);
  for (const name of await readdir(folder)) {
    const source = await readFile(new URL(name, folder), 'utf8');
    assert.doesNotMatch(source, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, name);
    assert.doesNotMatch(source, /firebase\/analytics/, name);
    assert.doesNotMatch(source, /console\./, name);
    // A web API key always starts this way; the pages get theirs from Hosting.
    assert.doesNotMatch(source, /AIza/, name);
    assert.doesNotMatch(source, /offlane-staging|offlane-73431/, name);
  }
});

test('the built scripts hold no Analytics, no API key and no project id', async () => {
  for (const page of pages) {
    const script = await read(`hosting/dist/assets/desktop/${page}.js`);
    // Firebase's core names Analytics in a list of what it knows about, so
    // the test looks for what only the Analytics code itself contains.
    assert.doesNotMatch(script, /analytics-internal|dataLayer|google-analytics/, page);
    assert.doesNotMatch(script, /AIza[0-9A-Za-z_-]{35}/, page);
    assert.doesNotMatch(script, /offlane-staging|offlane-73431/, page);
  }
});
