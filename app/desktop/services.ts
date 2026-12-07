import { initializeApp, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import {
  browserPopupRedirectResolver,
  browserSessionPersistence,
  connectAuthEmulator,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions';
import { configFrom, EMULATORS, NOT_SET_UP, REGION, type DesktopConfig } from './config';

/** What a page needs from Firebase, started once. */
export interface Services {
  readonly app: FirebaseApp;
  readonly auth: Auth;
  readonly functions: Functions;
  readonly config: DesktopConfig;
}

/** Thrown when the environment gives a page nothing it can start with. */
export class NotSetUp extends Error {
  constructor() {
    super(NOT_SET_UP);
  }
}

/**
 * The page's settings, from the environment the site was built in. Each name
 * is written out in full, because that is what puts its value in the page.
 */
export function readConfig(): DesktopConfig | null {
  return configFrom({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    appCheckKey: process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_KEY,
    emulators: process.env.NEXT_PUBLIC_FIREBASE_EMULATORS,
    mode: process.env.NODE_ENV,
  });
}

async function start(): Promise<Services> {
  const config = readConfig();
  if (config === null) throw new NotSetUp();
  const app = initializeApp(config.firebase);
  // App Check lets the functions tell our pages from a script that copies
  // their requests. Without a site key it doesn't start, and nothing of it
  // is loaded.
  if (config.appCheckKey !== null) {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(config.appCheckKey),
      isTokenAutoRefreshEnabled: true,
    });
  }
  const auth = initializeAuth(app, {
    // The browser's sign-in lasts only as long as this tab. The desktop app
    // is what stays signed in; a browser left signed in to an account that
    // is only used from the app would be something left behind.
    persistence: browserSessionPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  const functions = getFunctions(app, REGION);
  if (config.emulators) {
    connectAuthEmulator(auth, `http://${EMULATORS.host}:${EMULATORS.auth}`, {
      disableWarnings: true,
    });
    connectFunctionsEmulator(functions, EMULATORS.host, EMULATORS.functions);
  }
  // Wait until the tab's own sign-in, if it has one, has been read back.
  await auth.authStateReady();
  return { app, auth, functions, config };
}

let started: Promise<Services> | null = null;

/**
 * Starts Firebase for a page. It is started once however often it is asked
 * for, since Firebase refuses to be started twice.
 */
export function startServices(): Promise<Services> {
  started ??= start();
  return started;
}
