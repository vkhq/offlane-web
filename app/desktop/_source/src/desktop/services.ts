import type { FirebaseApp } from 'firebase/app';
import {
  browserPopupRedirectResolver,
  browserSessionPersistence,
  connectAuthEmulator,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions';
import { loadFirebaseApp, REGION } from '../firebaseApp.ts';
import { startAppCheck } from './appCheck.ts';
import { AUTH_PORT, emulatorHost, FUNCTIONS_PORT } from './emulators.ts';

/** What a page needs from Firebase, started once. */
export interface Services {
  app: FirebaseApp;
  auth: Auth;
  functions: Functions;
  /** The emulators' host when the page is served by the Hosting emulator. */
  emulator: string | null;
}

/** Starts Firebase for a page, with the config of the project serving it. */
export async function startServices(): Promise<Services> {
  const app = await loadFirebaseApp();
  startAppCheck(app);
  const auth = initializeAuth(app, {
    // The browser's sign-in lasts only as long as this tab. The desktop app
    // is what stays signed in; a browser left signed in to an account that
    // is only used from the app would be something left behind.
    persistence: browserSessionPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  const functions = getFunctions(app, REGION);
  const emulator = emulatorHost(window.location);
  if (emulator !== null) {
    connectAuthEmulator(auth, `http://${emulator}:${AUTH_PORT}`, { disableWarnings: true });
    connectFunctionsEmulator(functions, emulator, FUNCTIONS_PORT);
  }
  // Wait until the tab's own sign-in, if it has one, has been read back.
  await auth.authStateReady();
  return { app, auth, functions, emulator };
}
