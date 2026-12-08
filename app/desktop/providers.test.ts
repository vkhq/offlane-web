// The four ways to sign in, checked on their own: the one list the buttons
// come from, what each provider is asked for, how the account page names
// them, and which one a person is asked to sign in with once more.
import { readdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
  buttonWords,
  providerById,
  providerObject,
  providersFor,
  providerToConfirmWith,
  refusedCredential,
  signInMethodsLine,
} from './providers';
import { madeWithX, signsInWithX } from './x';

// The list as the site has it when built with X's client id.
const PROVIDERS = providersFor('an-x-client-id');
const ids = PROVIDERS.map((provider) => provider.id);

test('there are four providers, in the order of the buttons', () => {
  // The function hands a code only to a sign-in made with one of these four,
  // so a button outside them would sign people in and then turn them away.
  assert.deepEqual(ids, ['google.com', 'apple.com', 'github.com', 'x']);
  assert.deepEqual(
    PROVIDERS.map((provider) => provider.kind),
    ['firebase', 'firebase', 'firebase', 'own'],
  );
  assert.deepEqual(PROVIDERS[3], { kind: 'own', id: 'x', name: 'X', clientId: 'an-x-client-id' });
});

test("without X's client id there are three, in the same order", () => {
  assert.deepEqual(
    providersFor(null).map((provider) => provider.id),
    ['google.com', 'apple.com', 'github.com'],
  );
});

test('each button says "Continue with" and the name a person knows', () => {
  assert.deepEqual(PROVIDERS.map(buttonWords), [
    'Continue with Google',
    'Continue with Apple',
    'Continue with GitHub',
    'Continue with X',
  ]);
});

test('each provider is asked for an email address and a name, and nothing more', () => {
  const asked = PROVIDERS.flatMap((provider) => {
    if (provider.kind !== 'firebase') return [];
    const made = providerObject(provider) as { providerId: string; getScopes(): string[] };
    return [[made.providerId, made.getScopes()]];
  });
  assert.deepEqual(asked, [
    // Firebase's own Google provider always asks for the profile.
    ['google.com', ['profile']],
    ['apple.com', ['email', 'name']],
    ['github.com', ['user:email']],
    // X is asked in its own window; see x.test.ts.
  ]);
});

test('an id that is not one of the four is no provider', () => {
  assert.equal(providerById('github.com', PROVIDERS)?.name, 'GitHub');
  assert.equal(providerById('x', PROVIDERS)?.name, 'X');
  assert.equal(providerById('x', providersFor(null)), null);
  for (const id of ['password', 'facebook.com', 'twitter.com', 'GitHub', '', 'toString', undefined, null, 0]) {
    assert.equal(providerById(id, PROVIDERS), null, String(id));
  }
});

test('the account page says how a person signs in, with one to four names', () => {
  assert.equal(signInMethodsLine(['github.com']), 'You sign in with GitHub.');
  assert.equal(
    signInMethodsLine(['google.com', 'github.com']),
    'You sign in with Google and GitHub.',
  );
  assert.equal(
    signInMethodsLine(['google.com', 'apple.com', 'github.com']),
    'You sign in with Google, Apple and GitHub.',
  );
  // The names come in the buttons' order, each of them once.
  assert.equal(
    signInMethodsLine(['github.com', 'google.com', 'github.com']),
    'You sign in with Google and GitHub.',
  );
});

test('X is named from the sign-in, never from the providers the account lists', () => {
  assert.equal(signInMethodsLine([], true), 'You sign in with X.');
  assert.equal(signInMethodsLine(['x', 'twitter.com']), null);
  assert.equal(signInMethodsLine(['x', 'twitter.com'], false), null);
  assert.equal(signInMethodsLine(['github.com'], true), 'You sign in with GitHub and X.');
});

test('an account made with X names X even when this tab used Google', () => {
  // Its id starts x:, and the claims of a Google sign-in say nothing of X.
  const withX = signsInWithX({ firebase: { sign_in_provider: 'google.com' } }) || madeWithX('x:1234567890');
  assert.equal(signInMethodsLine(['google.com'], withX), 'You sign in with Google and X.');
});

test('a way of signing in that we do not know is left out of the line', () => {
  assert.equal(
    signInMethodsLine(['password', 'github.com', 'facebook.com', undefined]),
    'You sign in with GitHub.',
  );
  assert.equal(signInMethodsLine(['password']), null);
  assert.equal(signInMethodsLine([]), null);
});

// The account as the account page sees it.
const account = (ids: unknown[], withX = false, madeWithX = false) => ({ ids, withX, madeWithX });

test('a person proves it is them with the button they used in this tab', () => {
  const both = account(['github.com', 'google.com']);
  const confirm = (used: unknown, on: ReturnType<typeof account>) =>
    providerToConfirmWith(used, on, PROVIDERS);
  assert.equal(confirm('github.com', both)?.id, 'github.com');
  assert.equal(confirm('google.com', both)?.id, 'google.com');
  // After a reload the tab no longer knows, and takes the first of the three.
  assert.equal(confirm(null, both)?.id, 'google.com');
  assert.equal(confirm(null, account(['x', 'apple.com']))?.id, 'apple.com');
});

test('an account made with X proves it with X when X was used here, or it has nothing else', () => {
  const confirm = (used: unknown, on: ReturnType<typeof account>) =>
    providerToConfirmWith(used, on, PROVIDERS)?.id ?? null;
  // Made with X, nothing of Firebase on it: X, whatever this tab used.
  assert.equal(confirm(null, account([], false, true)), 'x');
  assert.equal(confirm('google.com', account([], false, true)), 'x');
  assert.equal(confirm('x', account([], true, true)), 'x');
  // Made with X and joined by Google: the button used here, else Google.
  const joined = account(['google.com'], false, true);
  assert.equal(confirm('google.com', joined), 'google.com');
  assert.equal(confirm('x', joined), 'x');
  assert.equal(confirm(null, joined), 'google.com');
  assert.equal(confirm('apple.com', joined), 'google.com');
  // Without X's button there is nothing to open for X.
  assert.equal(providerToConfirmWith(null, account([], true, true), providersFor(null)), null);
});

test('X is never used for an account that X is not on', () => {
  assert.equal(providerToConfirmWith('x', account([]), PROVIDERS), null);
  assert.equal(providerToConfirmWith('x', account(['github.com']), PROVIDERS)?.id, 'github.com');
});

test('nobody is asked to prove it with a button their account does not have', () => {
  // Otherwise signing in to some other account would count as proof.
  const confirm = (used: unknown, on: unknown[]) =>
    providerToConfirmWith(used, account(on), PROVIDERS);
  assert.equal(confirm('google.com', ['github.com'])?.id, 'github.com');
  assert.equal(confirm('password', ['password', 'apple.com'])?.id, 'apple.com');
  assert.equal(confirm('google.com', ['password']), null);
  assert.equal(confirm('google.com', []), null);
});

test('a refusal that carries nothing from the provider leaves nothing to keep', () => {
  for (const provider of PROVIDERS) {
    for (const error of [undefined, null, 'refused', {}, { code: 'auth/popup-blocked' }]) {
      assert.equal(refusedCredential(provider, error), null, provider.id);
    }
  }
});

test("Firebase's old provider for X is no longer imported anywhere", async () => {
  const folder = new URL('../', import.meta.url);
  const names = (await readdir(folder, { recursive: true })).filter((name) =>
    /\.(?:tsx?|mts)$/.test(name),
  );
  assert.ok(names.length > 10);
  const old = ['Twitter', 'AuthProvider'].join('');
  for (const name of names) {
    const source = await readFile(new URL(name, folder), 'utf8');
    assert.ok(!source.includes(old), name);
    // This test names the old id to check that it is gone.
    if (name.endsWith('providers.test.ts')) continue;
    assert.ok(!source.includes("'twitter.com'"), name);
  }
});
