// Signing in with X through X's own OAuth 2.0 window. The server function
// `signInWithX` holds X's secret and swaps the code for a sign-in; the page
// keeps everything else, in its memory only. These are the parts free of the
// browser and of Firebase, so that each can be tested on its own.

import { messageFor, SOMETHING_WENT_WRONG } from './messages';

/** X's own sign-in address. */
export const X_AUTHORIZE = 'https://x.com/i/oauth2/authorize';

/**
 * What X is asked for: who the person is, and their email address. The
 * address is kept on the account so that Offlane can write to the person.
 */
export const X_SCOPES = 'users.read tweet.read users.email';

/** The name and size of X's window. */
export const X_WINDOW = { name: 'offlane-x', features: 'popup,width=500,height=700' } as const;

/** What the window posts back, and nothing else is listened to. */
export const X_MESSAGE_KIND = 'offlane-x';

/** The path of the page X sends its window back to. */
export const X_CALLBACK_PATH = '/desktop/x-callback';

/** How often the page looks to see whether X's window was closed. */
export const X_WINDOW_CHECK_MS = 500;

/** Said by the function when X can't be reached. */
export const X_UNREACHABLE = "X can't be reached. Try again.";

/** Said when a person deleting an X account signs in to another one. */
export const WRONG_X_ACCOUNT = "That X account isn't the one signed in here.";

// An X client id is a short run of these characters. Anything else is not
// one, and the button stays away rather than send it to X.
const CLIENT_ID = /^[A-Za-z0-9._~-]{1,128}$/;

/** The X app's client id when the site was built with one, or null. */
export function xClientIdFrom(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim();
  return CLIENT_ID.test(id) ? id : null;
}

/** Where X sends its window back to: this same site. */
export function xCallbackAddress(origin: string): string {
  return `${origin}${X_CALLBACK_PATH}`;
}

/** Unpadded base64url, as OAuth's PKCE asks. */
export function base64url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The challenge X is shown for a verifier: base64url(SHA-256(verifier)). */
export async function challengeFor(verifier: string, crypto: Crypto = globalThis.crypto): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

/** What one press of the button makes. None of it leaves the page but the challenge and state. */
export interface XSecrets {
  readonly state: string;
  readonly verifier: string;
  readonly challenge: string;
}

/** A state and a verifier of 32 random bytes each, and the verifier's challenge. */
export async function makeSecrets(crypto: Crypto = globalThis.crypto): Promise<XSecrets> {
  const random = (): string => base64url(crypto.getRandomValues(new Uint8Array(32)));
  const state = random();
  const verifier = random();
  return { state, verifier, challenge: await challengeFor(verifier, crypto) };
}

/** X's sign-in address for one press, with exactly the seven things X needs. */
export function authorizeAddress({
  clientId,
  origin,
  state,
  challenge,
}: {
  clientId: string;
  origin: string;
  state: string;
  challenge: string;
}): string {
  const parameters: [string, string][] = [
    ['response_type', 'code'],
    ['client_id', clientId],
    ['redirect_uri', xCallbackAddress(origin)],
    ['scope', X_SCOPES],
    ['state', state],
    ['code_challenge', challenge],
    ['code_challenge_method', 'S256'],
  ];
  const query = parameters
    .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
    .join('&');
  return `${X_AUTHORIZE}?${query}`;
}

/**
 * One press, while it waits for X's window. `W` is the window that was
 * opened; only a message from that very window is listened to.
 */
export interface XPress<W> {
  readonly state: string;
  readonly verifier: string;
  readonly window: W;
}

export type XEvent =
  /** A message reached the page. */
  | { kind: 'message'; origin: string; ownOrigin: string; source: unknown; data: unknown }
  /** X's window was closed with no message. */
  | { kind: 'closed' }
  /** The press is over for another reason: a new press, signing out, leaving the page. */
  | { kind: 'ended' };

export type XOutcome =
  /** Not for this press: nothing happens, and the press goes on waiting. */
  | { kind: 'ignored' }
  /** The person gave up (pressed Cancel at X, or closed the window). Nothing is said. */
  | { kind: 'cancelled' }
  /** X's window came back with nothing that can be used. */
  | { kind: 'failed' }
  /** X's code, to be swapped by the function with the verifier. */
  | { kind: 'code'; code: string; verifier: string };

export interface XStep<W> {
  /** What the page goes on keeping. Null once the press is over. */
  readonly press: XPress<W> | null;
  readonly outcome: XOutcome;
}

// X's codes are far shorter; anything longer is not one.
const CODE_MAX = 2048;

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;

/**
 * What happens to a press at each event. A message counts only when it comes
 * from this site, from the window this press opened, is of our kind, and
 * carries this press's state; anything else is ignored without a word. The
 * first message that counts ends the press whatever it says, so the state
 * and verifier are used once at most.
 */
export function xStep<W>(press: XPress<W> | null, event: XEvent): XStep<W> {
  if (press === null) return { press: null, outcome: { kind: 'ignored' } };
  switch (event.kind) {
    case 'closed':
    case 'ended':
      return { press: null, outcome: { kind: 'cancelled' } };
    case 'message': {
      const ignored: XStep<W> = { press, outcome: { kind: 'ignored' } };
      if (event.origin !== event.ownOrigin) return ignored;
      if (event.source !== press.window) return ignored;
      const data = record(event.data);
      if (data === null || data.kind !== X_MESSAGE_KIND) return ignored;
      if (typeof data.state !== 'string' || data.state !== press.state) return ignored;
      // From here on the press is spent.
      if (data.error !== null && data.error !== undefined) {
        return { press: null, outcome: { kind: 'cancelled' } };
      }
      const { code } = data;
      if (typeof code !== 'string' || code === '' || code.length > CODE_MAX) {
        return { press: null, outcome: { kind: 'failed' } };
      }
      return { press: null, outcome: { kind: 'code', code, verifier: press.verifier } };
    }
  }
}

/** What the page that X sends back to posts to the page that opened it. */
export interface XCallbackMessage {
  readonly kind: typeof X_MESSAGE_KIND;
  readonly code: string | null;
  readonly state: string | null;
  readonly error: string | null;
}

/** The parts of the browser the callback page uses, so a test can stand in for them. */
export interface CallbackWindow {
  readonly location: { readonly search: string; readonly origin: string; readonly pathname: string };
  readonly history: { replaceState(data: unknown, unused: string, url: string): void };
  readonly opener: { postMessage(message: unknown, targetOrigin: string): void } | null;
  close(): void;
}

/**
 * The callback page's whole work. It reads X's answer from its own address
 * and takes it out of the address at once. With an opener it hands the
 * answer to it, on this site only, and closes; without one it posts nothing.
 * Answers whether it posted.
 */
export function handleXCallback(window: CallbackWindow): boolean {
  const parameters = new URLSearchParams(window.location.search);
  const message: XCallbackMessage = {
    kind: X_MESSAGE_KIND,
    code: parameters.get('code'),
    state: parameters.get('state'),
    error: parameters.get('error'),
  };
  window.history.replaceState(null, '', window.location.pathname);
  const { opener } = window;
  if (opener === null || opener === undefined) return false;
  try {
    opener.postMessage(message, window.location.origin);
  } catch {
    return false;
  }
  window.close();
  return true;
}

/**
 * True when a sign-in's claims say it was made with X. Firebase lists no
 * provider for such an account, so the server says so in the claims.
 */
export function signsInWithX(claims: unknown): boolean {
  return record(claims)?.signInWith === 'x';
}

/**
 * True for an account made with X, whose id is always `x:` and X's own id.
 * Such an account can be signed in to with X even when this tab used another
 * button, since Firebase joins a later sign-in with its address to it.
 */
export function madeWithX(accountId: unknown): boolean {
  return typeof accountId === 'string' && accountId.startsWith('x:') && accountId.length > 2;
}

/** Whether a fresh X sign-in made while deleting may go on to delete. */
export function sameAccount(signedInId: string, freshId: string): boolean {
  return signedInId !== '' && signedInId === freshId;
}

/**
 * The sentence for a failed swap of X's code. The function's refusals get
 * our words, never its own; a failure to sign in with its answer is said as
 * any other sign-in's would be.
 */
export function xFailure(error: unknown): string | null {
  const code = record(error)?.code;
  if (code === 'functions/unavailable') return X_UNREACHABLE;
  if (typeof code === 'string' && code.startsWith('functions/')) return SOMETHING_WENT_WRONG;
  return messageFor(error);
}
