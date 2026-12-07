// When the pages are served by the Hosting emulator they must talk to the
// other emulators, not to a real project. The ports are the fixed ones from
// firebase.json; a test keeps the two in step.

export const HOSTING_PORT = '5050';
export const AUTH_PORT = 9099;
export const FUNCTIONS_PORT = 5001;
export const FIRESTORE_PORT = 8080;

/**
 * The host the emulators are on, or null when the page is not being served by
 * the Hosting emulator. Only this computer's own two names count, and only on
 * the emulator's port, so a deployed page can never be turned towards one.
 */
export function emulatorHost(location: { hostname: string; port: string }): string | null {
  if (location.port !== HOSTING_PORT) return null;
  return location.hostname === 'localhost' || location.hostname === '127.0.0.1'
    ? location.hostname
    : null;
}
