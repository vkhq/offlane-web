import type { FirebaseError } from 'firebase/app';
import {
  GithubAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  TwitterAuthProvider,
  type AuthCredential,
  type AuthProvider,
} from 'firebase/auth';

// The ways a person can sign in. This one list is where the buttons' order
// and words come from, what each provider is asked for, and how the account
// page names them. The function that hands out codes keeps the same four ids,
// so a change to one list is a change to the other.

/** Firebase's own ids for the four. X is still `twitter.com` there. */
export type ProviderId = 'google.com' | 'apple.com' | 'github.com' | 'twitter.com';

export interface SignInProvider {
  readonly id: ProviderId;
  /** The word a person reads. */
  readonly name: string;
  /** What the provider is asked for beyond what it gives anyway. */
  readonly scopes: readonly string[];
}

/** In the order the buttons are shown. */
export const PROVIDERS: readonly SignInProvider[] = [
  { id: 'google.com', name: 'Google', scopes: [] },
  // Apple gives neither a name nor an address unless it is asked.
  { id: 'apple.com', name: 'Apple', scopes: ['email', 'name'] },
  // GitHub only gives an address that its owner keeps private when asked.
  { id: 'github.com', name: 'GitHub', scopes: ['user:email'] },
  { id: 'twitter.com', name: 'X', scopes: [] },
];

/** The provider with an id, or null for an id that is not one of ours. */
export function providerById(id: unknown): SignInProvider | null {
  return PROVIDERS.find((provider) => provider.id === id) ?? null;
}

/** What a button says. */
export function buttonWords(provider: SignInProvider): string {
  return `Continue with ${provider.name}`;
}

/** Makes what Firebase needs to open a provider's own sign-in window. */
export function providerObject(provider: SignInProvider): AuthProvider {
  switch (provider.id) {
    case 'google.com':
      return withScopes(new GoogleAuthProvider(), provider.scopes);
    case 'apple.com':
      return withScopes(new OAuthProvider('apple.com'), provider.scopes);
    case 'github.com':
      return withScopes(new GithubAuthProvider(), provider.scopes);
    case 'twitter.com':
      // X signs people in the older way, which has no scopes to ask for.
      return new TwitterAuthProvider();
  }
}

function withScopes<T extends OAuthProvider | GoogleAuthProvider | GithubAuthProvider>(
  provider: T,
  scopes: readonly string[],
): T {
  for (const scope of scopes) provider.addScope(scope);
  return provider;
}

/**
 * Reads, from a refused sign-in, the proof the provider gave that the person
 * is who they say. Null when the refusal carries none.
 */
export function refusedCredential(provider: SignInProvider, error: unknown): AuthCredential | null {
  try {
    const refusal = error as FirebaseError;
    switch (provider.id) {
      case 'google.com':
        return GoogleAuthProvider.credentialFromError(refusal);
      case 'apple.com':
        return OAuthProvider.credentialFromError(refusal);
      case 'github.com':
        return GithubAuthProvider.credentialFromError(refusal);
      case 'twitter.com':
        return TwitterAuthProvider.credentialFromError(refusal);
    }
  } catch {
    return null;
  }
}

/**
 * The account page's line about how a person signs in, such as "You sign in
 * with Google and GitHub". The names come in the buttons' order, whatever
 * order the account lists them in. An id we don't know is left out, and with
 * none that we know there is no line.
 */
export function signInMethodsLine(ids: readonly unknown[]): string | null {
  const names = PROVIDERS.filter((provider) => ids.includes(provider.id)).map(
    (provider) => provider.name,
  );
  const last = names.pop();
  if (last === undefined) return null;
  return `You sign in with ${names.length === 0 ? last : `${names.join(', ')} and ${last}`}.`;
}

/**
 * Which provider's window to open when a person must prove once more that an
 * account is theirs: the one they used in this tab, or else the first of the
 * four that the account has. Null when the account has none of them.
 */
export function providerToConfirmWith(
  usedInTab: unknown,
  ids: readonly unknown[],
): SignInProvider | null {
  const onAccount = PROVIDERS.filter((provider) => ids.includes(provider.id));
  return onAccount.find((provider) => provider.id === usedInTab) ?? onAccount[0] ?? null;
}
