// What the pages are told by the host they are built on: which Firebase
// project they belong to, and whether to talk to the emulators. No value is
// kept in the code; these are the rules for reading them, free of the browser
// and of Firebase so that each can be tested on its own.

/** Where the callable functions run. */
export const REGION = 'europe-west1';

export const PRODUCTION_PROJECT = 'offlane-73431';
export const STAGING_PROJECT = 'offlane-staging';

/** The only projects a page will start for. */
export const KNOWN_PROJECTS = [PRODUCTION_PROJECT, STAGING_PROJECT] as const;

export type ProjectId = (typeof KNOWN_PROJECTS)[number];

/** Where the emulators listen, on this computer only. */
export const EMULATORS = {
  host: '127.0.0.1',
  auth: 9099,
  functions: 5001,
  firestore: 8080,
} as const;

/** What the host's environment holds, before any of it is trusted. */
export interface Environment {
  readonly apiKey?: string;
  readonly authDomain?: string;
  readonly projectId?: string;
  readonly appId?: string;
  readonly appCheckKey?: string;
  readonly emulators?: string;
  /** `production` in a production build. */
  readonly mode?: string;
}

export interface DesktopConfig {
  readonly firebase: {
    readonly apiKey: string;
    readonly authDomain: string;
    readonly projectId: ProjectId;
    readonly appId: string;
  };
  /** The App Check site key, or null when App Check is not to start. */
  readonly appCheckKey: string | null;
  /** True when the pages talk to the emulators instead of a real project. */
  readonly emulators: boolean;
  /** True for every project but production. */
  readonly staging: boolean;
}

// A host name and nothing else: no scheme, no port, no path. The providers'
// windows are sent back to this host, so it must not be able to carry more.
const HOST = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/;

/** The project id when it is one of the two we know, or null. */
export function knownProject(value: unknown): ProjectId | null {
  return KNOWN_PROJECTS.find((project) => project === value) ?? null;
}

function filled(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

/**
 * True when the pages are to talk to the emulators. The switch only counts
 * outside a production build, so a deployed page can never be turned towards
 * someone's own computer.
 */
export function emulatorsOn(emulators: unknown, mode: unknown): boolean {
  return emulators === '1' && mode !== 'production';
}

/**
 * Reads the environment. Null means a page must not start: a value is
 * missing, or the project is not one of ours.
 */
export function configFrom(environment: Environment): DesktopConfig | null {
  const apiKey = filled(environment.apiKey);
  const authDomain = filled(environment.authDomain);
  const appId = filled(environment.appId);
  const projectId = knownProject(environment.projectId);
  if (apiKey === null || authDomain === null || appId === null || projectId === null) return null;
  if (!HOST.test(authDomain)) return null;
  return {
    firebase: { apiKey, authDomain, projectId, appId },
    appCheckKey: filled(environment.appCheckKey),
    emulators: emulatorsOn(environment.emulators, environment.mode),
    staging: projectId !== PRODUCTION_PROJECT,
  };
}

/** Said when the environment gives a page nothing it can start with. */
export const NOT_SET_UP = "This page isn't set up properly, so it can't be used.";
