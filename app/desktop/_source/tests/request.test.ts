// The sign-in page's decisions, checked on their own: which addresses it
// accepts, the only link it will ever open, and what it says when things fail.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { siteKeyFor } from '../../hosting/src/desktop/appCheck.ts';
import {
  alreadyHasAccount,
  messageFor,
  SOMETHING_WENT_WRONG,
} from '../../hosting/src/desktop/messages.ts';
import {
  codeStillGood,
  handBackLink,
  nameFrom,
  signInRequestFrom,
} from '../../hosting/src/desktop/request.ts';

const state = 'S'.repeat(43);
const challenge = 'C'.repeat(43);
const code = 'k'.repeat(43);

test('the page accepts exactly a state, a challenge and version 2', () => {
  assert.deepEqual(signInRequestFrom(`?state=${state}&challenge=${challenge}&v=2`), {
    state,
    challenge,
  });
  // The order doesn't matter, and every base64url character is allowed.
  const mixed = `${'aZ09_-'.repeat(7)}a`;
  assert.deepEqual(signInRequestFrom(`?v=2&challenge=${mixed}&state=${mixed}`), {
    state: mixed,
    challenge: mixed,
  });
});

test('anything missing, misshapen, repeated or extra is refused', () => {
  for (const search of [
    '',
    '?',
    `?state=${state}&challenge=${challenge}`,
    `?state=${state}&v=2`,
    `?challenge=${challenge}&v=2`,
    `?state=&challenge=${challenge}&v=2`,
    `?state=${state}&challenge=&v=2`,
    `?state=${state.slice(1)}&challenge=${challenge}&v=2`,
    `?state=${state}A&challenge=${challenge}&v=2`,
    `?state=${state}&challenge=${challenge.slice(1)}&v=2`,
    `?state=${state}&challenge=${challenge}A&v=2`,
    `?state=${state.slice(1)}=&challenge=${challenge}&v=2`,
    `?state=${state.slice(1)}/&challenge=${challenge}&v=2`,
    `?state=${state.slice(1)}%20&challenge=${challenge}&v=2`,
    `?state=${state.slice(1)}+&challenge=${challenge}&v=2`,
    `?state=${state}&challenge=${challenge.slice(1)}.&v=2`,
    `?state=${state.slice(9)}%3Cscript%3E&challenge=${challenge}&v=2`,
    `?state=${state}&challenge=${challenge}&v=1`,
    `?state=${state}&challenge=${challenge}&v=3`,
    `?state=${state}&challenge=${challenge}&v=`,
    `?state=${state}&challenge=${challenge}&v=02`,
    `?state=${state}&challenge=${challenge}&v=2.0`,
    `?state=${state}&challenge=${challenge}&v=2&port=49152`,
    `?state=${state}&challenge=${challenge}&v=2&redirect=https%3A%2F%2Fexample.com`,
    `?state=${state}&challenge=${challenge}&v=2&code=${code}`,
    `?state=${state}&challenge=${challenge}&v=2&`.concat('x'),
    `?state=${state}&state=${state}&challenge=${challenge}&v=2`,
    `?state=${state}&challenge=${challenge}&challenge=${challenge}&v=2`,
    `?state=${state}&challenge=${challenge}&v=2&v=2`,
    `?State=${state}&challenge=${challenge}&v=2`,
    `?state=${state}&challenge=${challenge}&port=49152`,
  ]) {
    assert.equal(signInRequestFrom(search), null, search);
  }
});

test('the link back to the app is made of a checked code and state, and nothing else', () => {
  assert.equal(handBackLink(code, state), `offlane://auth?code=${code}&state=${state}`);
  // Encoding leaves a well-formed code and state exactly as they are, so the
  // link holds each of them once and nothing more.
  const link = new URL(handBackLink('aZ09_-'.repeat(8), state) ?? '');
  assert.equal(link.protocol, 'offlane:');
  assert.equal(link.host, 'auth');
  assert.deepEqual([...link.searchParams.keys()], ['code', 'state']);
  assert.equal(link.searchParams.get('code'), 'aZ09_-'.repeat(8));
  assert.equal(link.searchParams.get('state'), state);
  assert.equal(link.hash, '');
});

test('no link is made from a code or a state that could carry something else', () => {
  for (const badCode of [
    undefined,
    null,
    42,
    [code],
    { code },
    '',
    'k'.repeat(15),
    'k'.repeat(513),
    `${code}&state=${state}`,
    `${code}#`,
    `${code}%26`,
    `${code} `,
    `${code}/../x`,
    `${code}=`,
    `${code}+`,
    'javascript:alert(1)',
  ]) {
    assert.equal(handBackLink(badCode, state), null, String(badCode));
  }
  for (const badState of [
    undefined,
    null,
    '',
    state.slice(1),
    `${state}A`,
    `${state.slice(1)}&`,
    `${state.slice(5)}&x=1&`,
    [state],
  ]) {
    assert.equal(handBackLink(code, badState), null, String(badState));
  }
});

test('a code is sent again only while it can still be swapped', () => {
  const issued = 1_800_000_000_000;
  assert.equal(codeStillGood(issued, issued), true);
  assert.equal(codeStillGood(issued, issued + 99_999), true);
  assert.equal(codeStillGood(issued, issued + 100_000), false);
  assert.equal(codeStillGood(issued, issued + 120_000), false);
  // A clock that went backwards proves nothing, so a new code is asked for.
  assert.equal(codeStillGood(issued, issued - 1), false);
});

test('a name is trimmed, and an empty or overlong one is no name', () => {
  assert.equal(nameFrom('  Sam Example  '), 'Sam Example');
  assert.equal(nameFrom('x'.repeat(100)), 'x'.repeat(100));
  assert.equal(nameFrom(''), null);
  assert.equal(nameFrom('   '), null);
  assert.equal(nameFrom('x'.repeat(101)), null);
});

test("a failure is put in our words, never in the server's", () => {
  assert.equal(messageFor({ code: 'auth/popup-closed-by-user' }), null);
  assert.match(messageFor({ code: 'auth/too-many-requests' }) ?? '', /Too many tries/);
  assert.match(messageFor({ code: 'auth/network-request-failed' }) ?? '', /Couldn't reach/);
  // The blocked window is named for no one provider: any of the four opens one.
  assert.equal(
    messageFor({ code: 'auth/popup-blocked' }),
    'Your browser blocked the sign-in window. Allow pop-ups for this page, then try again.',
  );
  // Nothing is left that speaks of a password. The codes that used to are
  // answered like any failure we have no words for.
  for (const old of [
    'auth/wrong-password',
    'auth/user-not-found',
    'auth/invalid-credential',
    'auth/invalid-email',
    'auth/missing-password',
    'auth/weak-password',
    'auth/email-already-in-use',
  ]) {
    assert.equal(messageFor({ code: old }), SOMETHING_WENT_WRONG, old);
  }
  const secret = 'eyJhbGciOiJub25lIn0.not-a-real-token';
  for (const error of [
    undefined,
    null,
    'auth/wrong-password',
    new Error(`Firebase: failed for ${secret}`),
    { code: 'auth/something-new', message: secret },
    { code: 42, message: secret },
    { code: 'constructor', message: secret },
    { code: '__proto__', message: secret },
  ]) {
    assert.equal(messageFor(error), SOMETHING_WENT_WRONG);
  }
});

test('an address that already has an account is told which button will be added', () => {
  assert.equal(
    alreadyHasAccount('GitHub'),
    'You already have an Offlane account with that email address. ' +
      'Sign in with the button you used before, and GitHub will be added to it.',
  );
  // When nothing could be kept to add later, nothing is promised.
  assert.equal(
    alreadyHasAccount(null),
    'You already have an Offlane account with that email address. ' +
      'Sign in with the button you used before.',
  );
  assert.equal(
    messageFor({ code: 'auth/account-exists-with-different-credential' }),
    alreadyHasAccount(null),
  );
});

test('App Check starts only for a project that has a site key', () => {
  const keys = { 'offlane-staging': 'a-site-key', empty: '' };
  assert.equal(siteKeyFor('offlane-staging', keys), 'a-site-key');
  for (const project of [undefined, null, 42, '', 'empty', 'offlane-73431', 'toString']) {
    assert.equal(siteKeyFor(project, keys), null, String(project));
  }
  // No project has a key yet, so no page starts it today.
  assert.equal(siteKeyFor('offlane-staging'), null);
  assert.equal(siteKeyFor('offlane-73431'), null);
});
