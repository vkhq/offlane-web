// What the pages are made of, read from each view as it is drawn and from
// the source: four buttons and nothing to type but a name, no other site's
// script, no Analytics, and nothing kept in the browser's storage.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'vitest';
import { AccountView, DeletedView, DeleteView } from './account/views';
import DesktopLayout, { metadata } from './layout';
import { buttonWords, providersFor } from './providers';
import { ContinueView, DoneView, FailedView, WorkingView } from './sign-in/views';
import { ErrorView, LoadingView, Shell, SignInView } from './views';
import { XCallback } from './x-callback/XCallback';

const nothing = (): void => undefined;
const email = 'person@example.com';

// The buttons as the site has them when built with X's client id.
const PROVIDERS = providersFor('an-x-client-id');

const signInForm = (heading: string, providers = PROVIDERS): ReactElement => (
  <SignInView
    heading={heading}
    providers={providers}
    message="A message."
    busy={false}
    onPress={nothing}
  />
);

/** Every view of each page, with everything it can show switched on. */
const pages: Record<string, ReactElement[]> = {
  'sign-in': [
    <LoadingView key="loading" />,
    <ErrorView key="error" text="An error." />,
    signInForm('Sign In to Offlane'),
    <ContinueView key="continue" who={email} busy={false} onContinue={nothing} onUseAnother={nothing} />,
    <WorkingView key="working" />,
    <FailedView key="failed" onRetry={nothing} />,
    <DoneView key="done" late onOpen={nothing} />,
  ],
  account: [
    <LoadingView key="loading" />,
    <ErrorView key="error" text="An error." />,
    signInForm('Sign In to Manage Your Account'),
    <AccountView
      key="account"
      name="Sam Example"
      email={email}
      methods="You sign in with Google."
      nameMessage="Your name has been saved."
      busy={false}
      onName={nothing}
      onSaveName={nothing}
      onSignOut={nothing}
      onDelete={nothing}
    />,
    <DeleteView key="delete" message="A message." busy={false} onConfirm={nothing} onCancel={nothing} />,
    <DeletedView key="deleted" />,
  ],
  'x-callback': [<XCallback key="x-callback" />],
};

const drawn = (view: ReactElement): string =>
  renderToStaticMarkup(
    <DesktopLayout>
      <Shell staging>{view}</Shell>
    </DesktopLayout>,
  );

const folder = new URL('./', import.meta.url);

/** The source of the pages, without their tests. */
async function sources(): Promise<[name: string, source: string][]> {
  const names = (await readdir(folder, { recursive: true })).filter(
    (name) => /\.(?:tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name),
  );
  assert.ok(names.length > 10);
  return Promise.all(
    names.map(async (name) => [name, await readFile(new URL(name, folder), 'utf8')] as [string, string]),
  );
}

test('neither page has an input of type password or email', () => {
  for (const [page, views] of Object.entries(pages)) {
    const html = views.map(drawn).join('\n');
    const inputs = [...html.matchAll(/<input\b[^>]*>/g)].map((input) => input[0]);
    // The one thing typed anywhere is the name on the account page.
    assert.equal(inputs.length, page === 'account' ? 1 : 0, page);
    for (const input of inputs) {
      assert.match(input, /\bname="name"/, page);
      assert.match(input, /\btype="text"/, page);
      assert.match(input, /\bmaxLength="100"/i, page);
    }
    assert.doesNotMatch(html, /type\s*=\s*["']?(?:password|email)/i, page);
    assert.doesNotMatch(html, /<(?:textarea|select)\b/i, page);
    assert.doesNotMatch(html, /password|verif|create account/i, page);
  }
});

test('both pages sign people in with the same four buttons, in order', () => {
  const forms = [signInForm('Sign In to Offlane'), signInForm('Sign In to Manage Your Account')]
    .map((form) => renderToStaticMarkup(form));
  for (const form of forms) {
    const buttons = [...form.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)];
    assert.deepEqual(
      buttons.map((button) => /data-provider="([^"]*)"/.exec(button[1] ?? '')?.[1]),
      PROVIDERS.map((provider) => provider.id),
    );
    for (const [index, button] of buttons.entries()) {
      const inside = button[2] ?? '';
      // The words a person reads, once the mark is taken away.
      const words = inside.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '');
      assert.equal(words.trim(), buttonWords(PROVIDERS[index]!));
      // Each has one mark, drawn in the page and passed over by a screen reader.
      const marks = [...inside.matchAll(/<svg\b[^>]*>/g)].map((mark) => mark[0]);
      assert.equal(marks.length, 1);
      assert.match(marks[0] ?? '', /aria-hidden="true"/);
    }
    assert.match(form, /New to Offlane\? Your account is made the first time you sign in\./);
  }
  assert.match(forms[0] ?? '', />Sign In to Offlane</);
  assert.match(forms[1] ?? '', />Sign In to Manage Your Account</);
  // Without its heading, which says what the page is for, the two are the same.
  const [first, second] = forms.map((form) => form.replace(/<h1\b[\s\S]*?<\/h1>/, ''));
  assert.equal(first, second);
});

test("without X's client id there are three buttons, and with it four, in order", () => {
  const ids = (providers: ReturnType<typeof providersFor>): string[] =>
    [...renderToStaticMarkup(signInForm('Sign In to Offlane', providers)).matchAll(
      /data-provider="([^"]*)"/g,
    )].map((match) => match[1] ?? '');
  assert.deepEqual(ids(providersFor(null)), ['google.com', 'apple.com', 'github.com']);
  assert.deepEqual(ids(providersFor('an-x-client-id')), ['google.com', 'apple.com', 'github.com', 'x']);
  const words = renderToStaticMarkup(signInForm('Sign In to Offlane', providersFor(null)));
  assert.doesNotMatch(words, /Continue with X/);
});

test('the page X comes back to says only that the window can be closed', () => {
  // It draws its own card; outside staging there is no mark.
  const html = renderToStaticMarkup(<XCallback />);
  const words = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  assert.equal(
    words,
    'Offlane This page needs JavaScript. Turn it on, then reload the page. You can close this window.',
  );
  assert.doesNotMatch(html, /code|state/i);
});

test('the page X comes back to loads nothing of Firebase', async () => {
  // It and everything it imports, followed to the end.
  const seen = new Set<string>();
  const follow = async (name: string): Promise<void> => {
    if (seen.has(name)) return;
    seen.add(name);
    const source = await readFile(new URL(name, folder), 'utf8');
    assert.doesNotMatch(source, /from '(?:firebase|@firebase)/, name);
    for (const [, path] of source.matchAll(/from '(\.{1,2}\/[^']+)'/g)) {
      const resolved = new URL(path!, new URL(name, folder)).pathname.slice(folder.pathname.length);
      const file = ['.ts', '.tsx'].map((ending) => resolved + ending);
      const found = (await readdir(new URL('./', new URL(file[0]!, folder)))).map(String);
      const match = file.find((candidate) => found.includes(candidate.split('/').pop()!));
      assert.ok(match, `${name} imports ${path}`);
      await follow(match);
    }
  };
  await follow('x-callback/XCallback.tsx');
  assert.deepEqual([...seen].sort(), ['config.ts', 'messages.ts', 'shell.tsx', 'x-callback/XCallback.tsx', 'x.ts']);
});

test('the site reads X\'s client id by its full name, and lists it for setting up', async () => {
  const source = await readFile(new URL('providers.ts', folder), 'utf8');
  assert.match(source, /process\.env\.NEXT_PUBLIC_X_CLIENT_ID/);
  const example = await readFile(new URL('../../.env.example', folder), 'utf8');
  assert.match(
    example,
    /# The X app's OAuth 2\.0 client id; without it there is no X button\.\nNEXT_PUBLIC_X_CLIENT_ID=\n/,
  );
});

test("Apple's button is black with white where the page is light, and white with black where it is dark", () => {
  const form = renderToStaticMarkup(signInForm('Sign In to Offlane'));
  const classes = (id: string): string[] =>
    (new RegExp(`<button\\b[^>]*data-provider="${id}"[^>]*>`).exec(form)?.[0] ?? '')
      .replace(/^.*class="([^"]*)".*$/, '$1')
      .split(/\s+/);
  for (const name of ['bg-black', 'text-white', 'dark:bg-white', 'dark:text-black']) {
    assert.ok(classes('apple.com').includes(name), name);
    assert.ok(!classes('github.com').includes(name), name);
  }
});

test('the views say what the pages have always said', () => {
  const said = (view: ReactElement): string =>
    renderToStaticMarkup(view)
      .replace(/<[^>]+>/g, ' ')
      .replace(/&#x27;|’/g, "'")
      .replace(/\s+/g, ' ');
  const [, , , proceed, working, failed, done] = pages['sign-in']!.map(said);
  assert.match(proceed!, /Sign In to Offlane This browser tab is signed in as person@example\.com \. Continue Use Another Account/);
  assert.match(working!, /Finishing… Getting Offlane ready to open\./);
  assert.match(failed!, /Couldn't Finish Signing In .* Try Again/);
  assert.match(done!, /You're Signed In Your browser will ask to open Offlane\. Allow it to finish signing in\. Open Offlane/);
  assert.match(done!, /Offlane didn't open\? Make sure it is installed and running, then try again\./);
  // The note about the app not opening is only there once it is late.
  assert.doesNotMatch(said(<DoneView late={false} onOpen={nothing} />), /didn't open/);

  const [, , , account, sure, deleted] = pages.account!.map(said);
  assert.match(account!, /Your Offlane Account Name .* Save Name Email Address person@example\.com You sign in with Google\./);
  assert.match(account!, /Sign Out of This Browser Offlane on your Mac stays signed in until you sign out there\. Delete Account…/);
  assert.match(sure!, /Delete Your Account\? .* It can't be undone\./);
  assert.match(sure!, /You'll be asked to sign in once more, so we know it's you\./);
  assert.match(sure!, /Delete Account Cancel/);
  assert.match(deleted!, /Your Account Is Deleted You can close this page\./);
});

test('a view shows nothing of a person it was not given', () => {
  // A view that is not shown is not in the page, so what one person saw is
  // gone as soon as the page is given nobody.
  const empty = drawn(
    <AccountView
      name=""
      email=""
      methods={null}
      nameMessage={null}
      busy={false}
      onName={nothing}
      onSaveName={nothing}
      onSignOut={nothing}
      onDelete={nothing}
    />,
  );
  assert.doesNotMatch(empty, /example|You sign in with|saved/);
  assert.doesNotMatch(empty, /role="status"/);
});

test('the mark for staging is shown only when asked for', () => {
  assert.match(renderToStaticMarkup(<Shell staging>x</Shell>), />Staging</);
  assert.doesNotMatch(renderToStaticMarkup(<Shell staging={false}>x</Shell>), /Staging/);
});

test('nothing drawn comes from another site, runs a script or carries its own style', () => {
  for (const [page, views] of Object.entries(pages)) {
    const html = views.map(drawn).join('\n');
    // Nothing is fetched from another site: no address with a host in it.
    assert.doesNotMatch(html, /(?:https?:)?\/\//, page);
    assert.doesNotMatch(html, /<script\b/i, page);
    assert.doesNotMatch(html, /\son[a-z]+\s*=/i, page);
    assert.doesNotMatch(html, /<(?:iframe|object|embed|img|link)\b/i, page);
    assert.doesNotMatch(html, /\sstyle\s*=/i, page);
    assert.doesNotMatch(html, /\shref\s*=/i, page);
  }
});

test('the layout keeps the pages out of search engines, and loads no script', async () => {
  assert.deepEqual(metadata.robots, { index: false });
  assert.equal(metadata.referrer, 'no-referrer');
  for (const name of ['layout.tsx', '../layout.tsx']) {
    const source = await readFile(new URL(name, folder), 'utf8');
    // Whatever counts visits elsewhere on the site belongs in a layout that
    // these pages are not under.
    assert.doesNotMatch(source, /next\/script|<script\b|analytics|gtag|third-parties/i, name);
  }
});

test('the source has nothing that signs in with a password or sends an email', async () => {
  for (const [name, source] of await sources()) {
    assert.doesNotMatch(
      source,
      /signInWithEmailAndPassword|createUserWithEmailAndPassword|sendPasswordResetEmail|sendEmailVerification|updatePassword|EmailAuthProvider|signInWithEmailLink|sendSignInLinkToEmail|signInAnonymously|signInWithRedirect/,
      name,
    );
  }
});

test('a refused sign-in is kept in memory only, never in storage or the address', async () => {
  // The one change to an address: the page X comes back to takes X's answer
  // out of its own, at once, and puts nothing in its place.
  const clearing = "window.history.replaceState(null, '', window.location.pathname);";
  for (const [name, source] of await sources()) {
    assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|document\.cookie/, name);
    const rest = name === 'x.ts' ? source.replace(clearing, '') : source;
    if (name === 'x.ts') assert.notEqual(rest, source, name);
    assert.doesNotMatch(
      rest,
      /history\.(?:pushState|replaceState)|location\.(?:hash|search)\s*=|useRouter|useSearchParams/,
      name,
    );
    // The tab's own sign-in is the one thing kept, and only for the tab.
    assert.doesNotMatch(source, /browserLocalPersistence|indexedDBLocalPersistence/, name);
  }
  assert.match(
    await readFile(new URL('services.ts', folder), 'utf8'),
    /persistence: browserSessionPersistence,/,
  );
});

test('the source never writes markup or its own colours, and never imports Analytics or a key', async () => {
  for (const [name, source] of await sources()) {
    assert.doesNotMatch(
      source,
      /innerHTML|outerHTML|insertAdjacentHTML|document\.write|dangerouslySetInnerHTML/,
      name,
    );
    assert.doesNotMatch(source, /firebase\/analytics|next\/script/, name);
    assert.doesNotMatch(source, /console\./, name);
    // A web API key always starts this way; the pages get theirs from the host.
    assert.doesNotMatch(source, /AIza/, name);
    if (name.endsWith('.tsx')) assert.doesNotMatch(source, /\bstyle=/, name);
    // No address of another site is written here. The one place that names
    // a server is the emulators' own, on this computer.
    // X's own sign-in address is the other, named once, in x.ts.
    if (name !== 'routing.ts') {
      const rest = source
        .replaceAll('http://${EMULATORS.host}', '')
        .replace(name === 'x.ts' ? "'https://x.com/i/oauth2/authorize'" : '', '');
      assert.doesNotMatch(rest, /https?:\/\//, name);
    }
  }
});

test('the look is the brand colour from the theme, in light and in dark', async () => {
  assert.match(await readFile(new URL('../theme.css', folder), 'utf8'), /--color-brand: #e5432a;/);
  const css = await readFile(new URL('desktop.css', folder), 'utf8');
  assert.match(css, /prefers-color-scheme: dark/);
  assert.doesNotMatch(css, /--color-brand:/);
  assert.doesNotMatch(css, /url\(|@import|@font-face/);
  assert.match(renderToStaticMarkup(<Shell staging={false}>x</Shell>), /\bbg-brand\b/);
});
