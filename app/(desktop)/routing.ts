import { knownProject } from './config';

// What the website passes through for these pages, and the headers it sends
// with them. `next.config.ts` takes both from here, so that a test can hold
// them to exactly this and nothing more.

export interface Rewrite {
  readonly source: string;
  readonly destination: string;
}

export interface RoutingEnvironment {
  readonly BACKEND_ORIGIN?: string;
  readonly NEXT_PUBLIC_FIREBASE_PROJECT_ID?: string;
}

/**
 * An origin and nothing else (scheme, host and perhaps a port), or null.
 * Plain http is only for this computer's own emulators.
 */
export function originFrom(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.origin !== value.replace(/\/$/, '')) return null;
  if (url.protocol === 'https:') return url.origin;
  const local = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
  return url.protocol === 'http:' && local ? url.origin : null;
}

/**
 * The two paths that are answered by another server. The site fetches the
 * answer itself and hands it on, so the browser never leaves this site; a
 * destination on another origin is what makes a rewrite do that.
 *
 * `/api` is the functions the desktop app calls. `/__/auth` is Firebase's
 * sign-in helper: with it served from this site's own host, every provider's
 * window calls back here. It is only ever fetched from one of our two
 * projects, and left out when the project is anything else.
 */
export function desktopRewrites(environment: RoutingEnvironment): Rewrite[] {
  const rewrites: Rewrite[] = [];
  const backend = originFrom(environment.BACKEND_ORIGIN);
  if (backend !== null) {
    rewrites.push({ source: '/api/:path*', destination: `${backend}/api/:path*` });
  }
  const project = knownProject(environment.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
  if (project !== null) {
    rewrites.push({
      source: '/__/auth/:path*',
      destination: `https://${project}.firebaseapp.com/__/auth/:path*`,
    });
  }
  return rewrites;
}

const HEADERS = [
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Robots-Tag', value: 'noindex' },
];

/**
 * Sent with the sign-in page, the page X comes back to and the account page:
 * the address of the sign-in page is told to no other site, and the pages are
 * kept out of search engines. The rest of the site is left alone.
 */
export const DESKTOP_HEADERS = ['/sign-in', '/sign-in/:path*', '/account'].map((source) => ({
  source,
  headers: HEADERS,
}));

