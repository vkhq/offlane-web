// Signing in with X through X's own window, checked on its own: the address
// X is sent to, the state, verifier and challenge, which messages count, and
// the page X sends its window back to.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'vitest';
import { SOMETHING_WENT_WRONG } from './messages';
import {
  authorizeAddress,
  base64url,
  challengeFor,
  handleXCallback,
  makeSecrets,
  madeWithX,
  sameAccount,
  signsInWithX,
  WRONG_X_ACCOUNT,
  X_UNREACHABLE,
  X_WINDOW,
  xCallbackAddress,
  xClientIdFrom,
  xFailure,
  xStep,
  type CallbackWindow,
  type XEvent,
  type XPress,
} from './x';

const origin = 'https://www.offlane.app';
const state = 'S'.repeat(43);
const challenge = 'C'.repeat(43);

test('X is sent exactly seven things, encoded, with this site to come back to', () => {
  const address = authorizeAddress({ clientId: 'a-client_id.1~', origin, state, challenge });
  const url = new URL(address);
  assert.equal(`${url.origin}${url.pathname}`, 'https://x.com/i/oauth2/authorize');
  assert.deepEqual(
    [...url.searchParams],
    [
      ['response_type', 'code'],
      ['client_id', 'a-client_id.1~'],
      ['redirect_uri', 'https://www.offlane.app/sign-in/x'],
      ['scope', 'users.read tweet.read users.email'],
      ['state', state],
      ['code_challenge', challenge],
      ['code_challenge_method', 'S256'],
    ],
  );
  // Spaces as %20 and the callback address as a single encoded value.
  assert.match(address, /&scope=users\.read%20tweet\.read%20users\.email&/);
  assert.match(address, /&redirect_uri=https%3A%2F%2Fwww\.offlane\.app%2Fsign-in%2Fx&/);
  assert.doesNotMatch(address, /[ +#]/);
});

test('the callback address is on the page’s own origin', () => {
  assert.equal(xCallbackAddress('http://localhost:3000'), 'http://localhost:3000/sign-in/x');
  for (const site of ['https://www.offlane.app', 'https://staging.offlane.app', 'http://localhost:3000']) {
    const url = new URL(authorizeAddress({ clientId: 'id', origin: site, state, challenge }));
    assert.equal(url.searchParams.get('redirect_uri'), `${site}/sign-in/x`, site);
  }
});

test('the window is named offlane-x and is 500 by 700', () => {
  assert.deepEqual(X_WINDOW, { name: 'offlane-x', features: 'popup,width=500,height=700' });
});

test('the challenge is the SHA-256 of the verifier, in base64url', async () => {
  // SHA-256 of "abc" is the FIPS 180-2 example, ba7816bf…20015ad in hex.
  const abc = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  const bytes = new Uint8Array(abc.match(/../g)!.map((pair) => parseInt(pair, 16)));
  assert.equal(await challengeFor('abc'), base64url(bytes));
  assert.equal(await challengeFor('abc'), 'ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0');
  // A verifier of the shape a press makes, worked out apart from this code.
  assert.equal(
    await challengeFor('dBjftJeZ4CVP-mJ92K9qcm1EHGt0nKN6Zm6EBVQbNgk'),
    'qEoxo1HCmIlm4QhGV-j9smLTdJ05YBFJpfctYqs_9e4',
  );
  assert.equal(base64url(new Uint8Array([0xfb, 0xff, 0xfe])), '-__-');
  assert.equal(base64url(new Uint8Array([1])), 'AQ');
});

test('each press makes a new state and verifier of 32 random bytes', async () => {
  const one = await makeSecrets();
  const two = await makeSecrets();
  for (const value of [one.state, one.verifier, one.challenge]) {
    assert.match(value, /^[A-Za-z0-9_-]{43}$/);
  }
  assert.equal(one.challenge, await challengeFor(one.verifier));
  assert.notEqual(one.state, one.verifier);
  assert.notEqual(one.state, two.state);
  assert.notEqual(one.verifier, two.verifier);
});

test('the client id is read as a value and nothing else', () => {
  assert.equal(xClientIdFrom('abc-DEF_1.2~'), 'abc-DEF_1.2~');
  assert.equal(xClientIdFrom('  abc  '), 'abc');
  for (const value of [undefined, null, '', '  ', 'a b', 'a&b=c', 'a/b', 'x'.repeat(129), 42]) {
    assert.equal(xClientIdFrom(value), null, String(value));
  }
});

// The window that was opened, and another one.
const opened = { name: 'opened' };
const other = { name: 'other' };
const press: XPress<typeof opened> = { state, verifier: 'the-verifier', window: opened };

const message = (data: unknown, overrides: Partial<XEvent & { kind: 'message' }> = {}): XEvent => ({
  kind: 'message',
  origin,
  ownOrigin: origin,
  source: opened,
  data,
  ...overrides,
});
const good = { kind: 'offlane-x', code: 'a-code', state, error: null };

test('a message from another origin, window or kind, or with a wrong state, is ignored', () => {
  for (const event of [
    message(good, { origin: 'https://evil.example' }),
    message(good, { origin: 'https://www.offlane.app.evil.example' }),
    message(good, { origin: 'null' }),
    message(good, { source: other }),
    message(good, { source: null }),
    message({ ...good, kind: 'offlane-y' }),
    message({ ...good, kind: undefined }),
    message({ ...good, state: 'T'.repeat(43) }),
    message({ ...good, state: undefined }),
    message({ ...good, state: [state] }),
    message('offlane-x'),
    message(null),
    message(undefined),
  ]) {
    const step = xStep(press, event);
    // The press goes on waiting, with its state and verifier.
    assert.equal(step.press, press, JSON.stringify(event));
    assert.deepEqual(step.outcome, { kind: 'ignored' });
  }
});

test('the right message is accepted once, and a second is ignored', () => {
  const first = xStep(press, message(good));
  assert.deepEqual(first.outcome, { kind: 'code', code: 'a-code', verifier: 'the-verifier' });
  assert.equal(first.press, null);
  assert.deepEqual(xStep(first.press, message(good)), { press: null, outcome: { kind: 'ignored' } });
});

test('any accepted message ends the press, good or bad', () => {
  // X's own error (the person pressed Cancel) ends it without a word.
  for (const error of ['access_denied', '']) {
    assert.deepEqual(xStep(press, message({ ...good, code: null, error })), {
      press: null,
      outcome: { kind: 'cancelled' },
    });
  }
  // No code, or one that is not a code, is a failure.
  for (const code of [null, undefined, '', 42, 'c'.repeat(2049)]) {
    assert.deepEqual(xStep(press, message({ ...good, code })), {
      press: null,
      outcome: { kind: 'failed' },
    });
  }
});

test('the state and verifier are gone once the window closes, or the press ends', () => {
  for (const event of [{ kind: 'closed' }, { kind: 'ended' }] as const) {
    const step = xStep(press, event);
    assert.deepEqual(step, { press: null, outcome: { kind: 'cancelled' } });
    // A message that comes after counts for nothing.
    assert.deepEqual(xStep(step.press, message(good)).outcome, { kind: 'ignored' });
  }
});

/** A stand-in for the callback page's window. */
function callbackWindow(search: string, withOpener: boolean) {
  const posted: [unknown, string][] = [];
  const addresses: string[] = [];
  let closed = false;
  const window: CallbackWindow = {
    location: { search, origin, pathname: '/sign-in/x' },
    history: { replaceState: (_data, _unused, url) => void addresses.push(url) },
    opener: withOpener ? { postMessage: (data, target) => void posted.push([data, target]) } : null,
    close: () => {
      closed = true;
    },
  };
  return { window, posted, addresses, closed: () => closed };
}

test('the callback page posts to its own origin only, clears its address and closes', () => {
  const page = callbackWindow(`?state=${state}&code=a-code`, true);
  assert.equal(handleXCallback(page.window), true);
  assert.deepEqual(page.posted, [
    [{ kind: 'offlane-x', code: 'a-code', state, error: null }, 'https://www.offlane.app'],
  ]);
  assert.deepEqual(page.addresses, ['/sign-in/x']);
  assert.equal(page.closed(), true);

  const cancelled = callbackWindow(`?error=access_denied&state=${state}`, true);
  handleXCallback(cancelled.window);
  assert.deepEqual(cancelled.posted[0]?.[0], {
    kind: 'offlane-x',
    code: null,
    state,
    error: 'access_denied',
  });
});

test('with no opener the callback page posts nothing, and still clears its address', () => {
  const page = callbackWindow(`?state=${state}&code=a-code`, false);
  assert.equal(handleXCallback(page.window), false);
  assert.deepEqual(page.posted, []);
  assert.deepEqual(page.addresses, ['/sign-in/x']);
  assert.equal(page.closed(), false);
});

test('deleting goes on only when the fresh sign-in is the same account', () => {
  assert.equal(sameAccount('uid-1', 'uid-1'), true);
  assert.equal(sameAccount('uid-1', 'uid-2'), false);
  assert.equal(sameAccount('', ''), false);
  assert.equal(WRONG_X_ACCOUNT, "That X account isn't the one signed in here.");
});

test("the function's refusals are put in our words", () => {
  assert.equal(xFailure({ code: 'functions/unavailable', message: 'from the server' }), X_UNREACHABLE);
  assert.equal(X_UNREACHABLE, "X can't be reached. Try again.");
  assert.equal(xFailure({ code: 'functions/permission-denied' }), SOMETHING_WENT_WRONG);
  assert.equal(xFailure({ code: 'functions/internal' }), SOMETHING_WENT_WRONG);
  assert.equal(xFailure({ code: 'auth/network-request-failed' }), "Couldn't reach the server. Check your connection and try again.");
  assert.equal(xFailure(new Error('anything')), SOMETHING_WENT_WRONG);
});

test('an account is named as an X account only from its claim', () => {
  assert.equal(signsInWithX({ signInWith: 'x' }), true);
  for (const claims of [{}, { signInWith: 'X' }, { signInWith: ['x'] }, { firebase: { sign_in_provider: 'x' } }, null, undefined, 'x']) {
    assert.equal(signsInWithX(claims), false, JSON.stringify(claims));
  }
});

test('an account made with X is known by its id, which starts x:', () => {
  assert.equal(madeWithX('x:1234567890'), true);
  for (const id of ['', 'x:', 'X:123', 'x123', 'ax:123', ' x:123', 'abcDEF123', null, undefined, 42]) {
    assert.equal(madeWithX(id), false, String(id));
  }
});

test('the account page checks the fresh X sign-in before it deletes anything', async () => {
  const source = await readFile(new URL('account/Account.tsx', import.meta.url), 'utf8');
  // The line names X from the claim of the ID token.
  assert.match(source, /signsInWithX\(\(await getIdTokenResult\(user\)\)\.claims\)/);
  // Or from its id, when this tab signed in to it with another button.
  assert.match(source, /signsInWithX\(\(await getIdTokenResult\(user\)\)\.claims\) \|\| madeWithX\(user\.uid\)/);
  // X's window is opened only when X is the button to confirm with.
  assert.match(source, /if \(provider === null \? x : provider\.kind === 'own'\) \{\n\s*if \(!\(await confirmWithX\(/);
  const check = source.indexOf('if (sameAccount(user.uid, fresh.uid)) return true;');
  const signOut = source.indexOf('signIn.signOutOfTab(started.auth, WRONG_X_ACCOUNT)');
  const del = source.indexOf("'deleteAccount'");
  assert.ok(check > 0 && check < signOut && signOut < del);
  // Apple's revoke stays for Apple alone.
  assert.match(source, /if \(provider\.id === 'apple\.com'\) await revokeAppleSignIn/);
});
