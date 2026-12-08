// The decisions the sign-in page makes about what it was sent and what it
// hands back. They are kept free of the browser and of Firebase so that each
// one can be tested on its own.

// The desktop app makes its state and its challenge from 32 bytes each, and
// 32 bytes in unpadded base64url are always exactly 43 characters.
const BASE64URL_OF_32_BYTES = /^[A-Za-z0-9_-]{43}$/;

// The shape the desktop app accepts for a code in its link. A code that
// doesn't fit would be dropped there, so it is refused here first.
const CODE = /^[A-Za-z0-9_-]{16,512}$/;

// The only version of the hand-back this page speaks.
const VERSION = '2';

// A code can be swapped for two minutes. The page stops reusing one a little
// sooner, so that a link it opens is never already dead when the app gets it.
const CODE_REUSE_MS = 100_000;

/** What the desktop app asked for when it opened the sign-in page. */
export interface SignInRequest {
  readonly state: string;
  readonly challenge: string;
}

/**
 * Reads the page's own address. The desktop app sends exactly three things,
 * once each: its state, its challenge and the version. Anything else (a part
 * missing, repeated, misshapen or extra) means the link was not made by the
 * app, or was changed on the way, and the page refuses to go on.
 */
export function signInRequestFrom(search: string): SignInRequest | null {
  const parameters = new URLSearchParams(search);
  const names = [...parameters.keys()];
  if (names.length !== 3) return null;
  for (const name of ['state', 'challenge', 'v']) {
    if (parameters.getAll(name).length !== 1) return null;
  }
  const state = parameters.get('state') ?? '';
  const challenge = parameters.get('challenge') ?? '';
  if (parameters.get('v') !== VERSION) return null;
  if (!BASE64URL_OF_32_BYTES.test(state) || !BASE64URL_OF_32_BYTES.test(challenge)) return null;
  return { state, challenge };
}

/**
 * Builds the link that opens the desktop app with the one-time code. Both
 * parts are checked again here, so that nothing a server or an address could
 * slip in ever ends up in a link the browser is asked to open, and both are
 * encoded as a link needs.
 */
export function handBackLink(code: unknown, state: unknown): string | null {
  if (typeof code !== 'string' || !CODE.test(code)) return null;
  if (typeof state !== 'string' || !BASE64URL_OF_32_BYTES.test(state)) return null;
  return `offlane://auth?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`;
}

/** True while a code is young enough to be worth sending to the app again. */
export function codeStillGood(issuedAtMs: number, nowMs: number): boolean {
  const age = nowMs - issuedAtMs;
  return age >= 0 && age < CODE_REUSE_MS;
}

/** The longest name the account keeps. The database refuses a longer one. */
export const NAME_MAX = 100;

/** Tidies a typed name. Null means there is no usable name. */
export function nameFrom(typed: string): string | null {
  const name = typed.trim();
  return name === '' || name.length > NAME_MAX ? null : name;
}
