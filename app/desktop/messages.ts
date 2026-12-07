// What the pages say when something fails. Firebase's own error text is never
// shown: it is written for developers and can carry details of the request.
// Only its short code is read, and every code we don't know gets one plain
// sentence.

const MESSAGES: Readonly<Record<string, string | null>> = {
  // Closing a provider's window is a choice, not a failure, so nothing is said.
  'auth/popup-closed-by-user': null,
  'auth/cancelled-popup-request': null,
  'auth/user-cancelled': null,
  'auth/popup-blocked':
    'Your browser blocked the sign-in window. Allow pop-ups for this page, then try again.',
  'auth/account-exists-with-different-credential': alreadyHasAccount(null),
  'auth/user-mismatch': "That isn't the account you are signed in to.",
  'auth/too-many-requests': 'Too many tries. Wait a little, then try again.',
  'auth/network-request-failed': "Couldn't reach the server. Check your connection and try again.",
  'auth/user-disabled': 'This account has been switched off.',
  'auth/user-token-expired': 'Sign in again to do that.',
  'auth/requires-recent-login': 'Sign in again to do that.',
};

/**
 * Said when a button's address already has an account made with another
 * button. Given the name of the button that was refused, it also says that
 * the button will be added to the account; without one, it promises nothing.
 */
export function alreadyHasAccount(refused: string | null): string {
  const first = 'You already have an Offlane account with that email address.';
  return refused === null
    ? `${first} Sign in with the button you used before.`
    : `${first} Sign in with the button you used before, and ${refused} will be added to it.`;
}

/** Said for anything we have no better words for. */
export const SOMETHING_WENT_WRONG = 'Something went wrong. Try again.';

/** The sentence to show for a failure, or null when nothing should be said. */
export function messageFor(error: unknown): string | null {
  const code =
    typeof error === 'object' && error !== null ? (error as { code?: unknown }).code : undefined;
  if (typeof code === 'string' && Object.hasOwn(MESSAGES, code)) return MESSAGES[code] ?? null;
  return SOMETHING_WENT_WRONG;
}
