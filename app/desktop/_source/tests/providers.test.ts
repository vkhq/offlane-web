// The four ways to sign in, checked on their own: the one list the buttons
// come from, what each provider is asked for, how the account page names
// them, and which one a person is asked to sign in with once more.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SIGN_IN_PROVIDERS } from '../../functions/src/desktopAuth.ts';
import {
  buttonWords,
  providerById,
  providerObject,
  PROVIDERS,
  providerToConfirmWith,
  refusedCredential,
  signInMethodsLine,
} from '../../hosting/src/desktop/providers.ts';

const ids = PROVIDERS.map((provider) => provider.id);

test('the pages and the function agree on the four providers', () => {
  assert.deepEqual(ids, ['google.com', 'apple.com', 'github.com', 'twitter.com']);
  // The function hands a code only to a sign-in made with one of its list,
  // so a button missing from it would sign people in and then turn them away.
  assert.deepEqual(ids, [...SIGN_IN_PROVIDERS]);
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
  const asked = PROVIDERS.map((provider) => {
    const made = providerObject(provider) as { providerId: string; getScopes(): string[] };
    return [made.providerId, made.getScopes()];
  });
  assert.deepEqual(asked, [
    // Firebase's own Google provider always asks for the profile.
    ['google.com', ['profile']],
    ['apple.com', ['email', 'name']],
    ['github.com', ['user:email']],
    // X has no scopes to ask for.
    ['twitter.com', []],
  ]);
});

test('an id that is not one of the four is no provider', () => {
  assert.equal(providerById('github.com')?.name, 'GitHub');
  for (const id of ['password', 'facebook.com', 'GitHub', '', 'toString', undefined, null, 0]) {
    assert.equal(providerById(id), null, String(id));
  }
});

test('the account page says how a person signs in, with one to four names', () => {
  assert.equal(signInMethodsLine(['github.com']), 'You sign in with GitHub.');
  assert.equal(
    signInMethodsLine(['google.com', 'github.com']),
    'You sign in with Google and GitHub.',
  );
  assert.equal(
    signInMethodsLine(['google.com', 'apple.com', 'twitter.com']),
    'You sign in with Google, Apple and X.',
  );
  assert.equal(
    signInMethodsLine(['google.com', 'apple.com', 'github.com', 'twitter.com']),
    'You sign in with Google, Apple, GitHub and X.',
  );
  // The names come in the buttons' order, each of them once.
  assert.equal(
    signInMethodsLine(['twitter.com', 'google.com', 'twitter.com']),
    'You sign in with Google and X.',
  );
});

test('a way of signing in that we do not know is left out of the line', () => {
  assert.equal(
    signInMethodsLine(['password', 'github.com', 'facebook.com', undefined]),
    'You sign in with GitHub.',
  );
  assert.equal(signInMethodsLine(['password']), null);
  assert.equal(signInMethodsLine([]), null);
});

test('a person proves it is them with the button they used in this tab', () => {
  const both = ['github.com', 'google.com'];
  assert.equal(providerToConfirmWith('github.com', both)?.id, 'github.com');
  assert.equal(providerToConfirmWith('google.com', both)?.id, 'google.com');
  // After a reload the tab no longer knows, and takes the first of the four.
  assert.equal(providerToConfirmWith(null, both)?.id, 'google.com');
  assert.equal(providerToConfirmWith(null, ['twitter.com', 'apple.com'])?.id, 'apple.com');
});

test('nobody is asked to prove it with a button their account does not have', () => {
  // Otherwise signing in to some other account would count as proof.
  assert.equal(providerToConfirmWith('google.com', ['github.com'])?.id, 'github.com');
  assert.equal(providerToConfirmWith('password', ['password', 'twitter.com'])?.id, 'twitter.com');
  assert.equal(providerToConfirmWith('google.com', ['password']), null);
  assert.equal(providerToConfirmWith('google.com', []), null);
});

test('a refusal that carries nothing from the provider leaves nothing to keep', () => {
  for (const provider of PROVIDERS) {
    for (const error of [undefined, null, 'refused', {}, { code: 'auth/popup-blocked' }]) {
      assert.equal(refusedCredential(provider, error), null, provider.id);
    }
  }
});
