import type { FirebaseError } from 'firebase/app';
import {
  GithubAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  type AuthCredential,
  type AuthProvider,
} from 'firebase/auth';
import { xClientIdFrom } from './x';

// The ways a person can sign in. This one list is where the buttons' order
// and words come from, what each provider is asked for, and how the account
// page names them. The function that hands out codes keeps the same four,
// so a change to one list is a change to the other. It knows X's by the
// claim `signInWith: 'x'` that the function `signInWithX` puts on its sign-in,
// and an account made with X by its id, which starts `x:`.

/** The three that Firebase signs people in with, by Firebase's own ids. */
export type FirebaseProviderId = 'google.com' | 'apple.com' | 'github.com';

/** Ours for X, which the page signs people in with itself. */
export type ProviderId = FirebaseProviderId | 'x';

export type SignInProvider =
  | {
      readonly kind: 'firebase';
      readonly id: FirebaseProviderId;
      /** The word a person reads. */
      readonly name: string;
      /** What the provider is asked for beyond what it gives anyway. */
      readonly scopes: readonly string[];
    }
  | {
      readonly kind: 'own';
      readonly id: 'x';
      readonly name: string;
      /** The X app's OAuth 2.0 client id. */
      readonly clientId: string;
    };

const FIREBASE_PROVIDERS = [
  { kind: 'firebase', id: 'google.com', name: 'Google', scopes: [] },
  // Apple gives neither a name nor an address unless it is asked.
  { kind: 'firebase', id: 'apple.com', name: 'Apple', scopes: ['email', 'name'] },
  // GitHub only gives an address that its owner keeps private when asked.
  { kind: 'firebase', id: 'github.com', name: 'GitHub', scopes: ['user:email'] },
] as const satisfies readonly SignInProvider[];

/**
 * The buttons, in the order they are shown. X's is there only when the site
 * was built with X's client id; without it there are three.
 */
export function providersFor(xClientId: string | null): readonly SignInProvider[] {
  return xClientId === null
    ? FIREBASE_PROVIDERS
    : [...FIREBASE_PROVIDERS, { kind: 'own', id: 'x', name: 'X', clientId: xClientId }];
}

/**
 * The buttons this site shows. The name is written out in full, because that
 * is what puts its value in the page.
 */
export const PROVIDERS: readonly SignInProvider[] = providersFor(
  xClientIdFrom(process.env.NEXT_PUBLIC_X_CLIENT_ID),
);

/** The names of all four, in the buttons' order, whether or not X's is shown. */
const NAMES: readonly (readonly [ProviderId, string])[] = [
  ...FIREBASE_PROVIDERS.map((provider) => [provider.id, provider.name] as const),
  ['x', 'X'],
];

/** The provider with an id, or null for an id that is not one of ours. */
export function providerById(
  id: unknown,
  providers: readonly SignInProvider[] = PROVIDERS,
): SignInProvider | null {
  return providers.find((provider) => provider.id === id) ?? null;
}

/** What a button says. */
export function buttonWords(provider: SignInProvider): string {
  return `Continue with ${provider.name}`;
}

/** Makes what Firebase needs to open a provider's own sign-in window. */
export function providerObject(provider: SignInProvider & { kind: 'firebase' }): AuthProvider {
  switch (provider.id) {
    case 'google.com':
      return withScopes(new GoogleAuthProvider(), provider.scopes);
    case 'apple.com':
      return withScopes(new OAuthProvider('apple.com'), provider.scopes);
    case 'github.com':
      return withScopes(new GithubAuthProvider(), provider.scopes);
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
 * is who they say. Null when the refusal carries none, and always for X,
 * whose sign-in Firebase never refuses: the function makes it.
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
      case 'x':
        return null;
    }
  } catch {
    return null;
  }
}

/**
 * The account page's line about how a person signs in, such as "You sign in
 * with Google and GitHub". `ids` are the account's own providers, from which
 * the three of Firebase are named; X is named only when `withX` says so (it
 * comes from the account's sign-in or its id, never its providers). The
 * names come in the buttons' order. An id we don't know is left out, and with none that we
 * know there is no line.
 */
export function signInMethodsLine(ids: readonly unknown[], withX = false): string | null {
  const names = NAMES.filter(([id]) => (id === 'x' ? withX : ids.includes(id))).map(
    ([, name]) => name,
  );
  const last = names.pop();
  if (last === undefined) return null;
  return `You sign in with ${names.length === 0 ? last : `${names.join(', ')} and ${last}`}.`;
}

/** What the account page knows of an account when it must be proved. */
export interface AccountToConfirm {
  /** The account's own providers. */
  readonly ids: readonly unknown[];
  /** True when the account can be signed in to with X. */
  readonly withX: boolean;
  /** True for an account made with X: its id starts `x:`. */
  readonly madeWithX: boolean;
}

/**
 * Which provider's window to open when a person must prove once more that an
 * account is theirs: the button they used in this tab, when it is on the
 * account; else X, for an account made with X that has none of the three of
 * Firebase; else the first of the three that the account has. Null when
 * there is none to open. A button that is not on the account is never used,
 * or signing in to some other account would count as proof.
 */
export function providerToConfirmWith(
  usedInTab: unknown,
  account: AccountToConfirm,
  providers: readonly SignInProvider[] = PROVIDERS,
): SignInProvider | null {
  const x = providers.find((provider) => provider.id === 'x') ?? null;
  const xOnAccount = account.withX || account.madeWithX;
  const onAccount = providers.filter(
    (provider) => provider.kind === 'firebase' && account.ids.includes(provider.id),
  );
  if (usedInTab === 'x' && xOnAccount) return x;
  const used = onAccount.find((provider) => provider.id === usedInTab);
  if (used !== undefined) return used;
  if (account.madeWithX && onAccount.length === 0) return x;
  return onAccount[0] ?? null;
}
