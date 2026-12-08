import type { ProviderId } from './providers';

// One person, several buttons. An account belongs to an email address, so
// when a button's address already has an account made with another button,
// the sign-in is refused. The page then keeps what the provider gave it, and
// once the person has signed in with their earlier button, adds the new one
// to that same account. What is kept lives in the page's memory only, and
// these are the rules for it, free of the browser and of Firebase.

/**
 * How long a refused sign-in waits to be added. On a computer that people
 * share, a tab left open after a refusal must not add one person's button to
 * the account of whoever signs in there much later.
 */
export const KEPT_FOR_MS = 10 * 60 * 1000;

/** What a refused sign-in leaves behind. `C` is the provider's proof. */
export interface Kept<C> {
  readonly credential: C;
  readonly provider: ProviderId;
  /** The address the refused sign-in was for, in lower case. */
  readonly email: string;
  /** When it was refused, by the page's own clock. */
  readonly keptAt: number;
}

export type LinkEvent<C> =
  /** A button's address already has an account made with another button. */
  | { kind: 'refused'; provider: ProviderId; credential: C | null; email: unknown; at: number }
  /** Someone has now signed in on the page, with this button. */
  | { kind: 'signedIn'; provider: ProviderId; email: string | null; at: number }
  /** The person signed out, chose another account, or the page is going away. */
  | { kind: 'forgotten' };

export interface LinkStep<C> {
  /** What the page goes on keeping. */
  readonly kept: Kept<C> | null;
  /** What to add to the account of the person who just signed in. */
  readonly toLink: Kept<C> | null;
}

const sameAddress = (one: string, other: string | null): boolean =>
  other !== null && one === other.trim().toLowerCase();

/** True while a kept sign-in is young enough to be added. */
export function stillKept(keptAt: number, nowMs: number): boolean {
  const age = nowMs - keptAt;
  return age >= 0 && age < KEPT_FOR_MS;
}

/**
 * What happens to the kept sign-in at each event. It is used once at most: any
 * sign-in spends it, whether or not it could be added.
 *
 * It is added only to an account with the very address it was refused for,
 * and only for ten minutes. A person who is refused for one address and then
 * signs in to an account with another has two accounts, and the refused
 * button belongs to neither more than the other, so it is dropped.
 *
 * An X account is always an account of its own, so a sign-in with X drops
 * what was kept and adds nothing to it, whatever its address.
 */
export function linkStep<C>(kept: Kept<C> | null, event: LinkEvent<C>): LinkStep<C> {
  switch (event.kind) {
    case 'refused': {
      const { provider, credential, email, at } = event;
      // A new refusal replaces the last one. Without the proof or the
      // address there is nothing that could be added later.
      if (credential === null || typeof email !== 'string' || email.trim() === '') {
        return { kept: null, toLink: null };
      }
      return {
        kept: { credential, provider, email: email.trim().toLowerCase(), keptAt: at },
        toLink: null,
      };
    }
    case 'signedIn':
      return {
        kept: null,
        toLink:
          kept !== null &&
          event.provider !== 'x' &&
          sameAddress(kept.email, event.email) &&
          stillKept(kept.keptAt, event.at)
            ? kept
            : null,
      };
    case 'forgotten':
      return { kept: null, toLink: null };
  }
}

/**
 * Adds a kept sign-in to the account. A failure stops nothing, since the
 * person is signed in either way; the answer only says whether it was added.
 */
export async function addKept<C>(
  toLink: Kept<C> | null,
  link: (credential: C) => Promise<unknown>,
): Promise<boolean> {
  if (toLink === null) return false;
  try {
    await link(toLink.credential);
    return true;
  } catch {
    return false;
  }
}
