import type { FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';

// App Check lets the functions tell our pages from a script that copies their
// requests. It needs a reCAPTCHA Enterprise site key for each project. A site
// key is public, like the rest of a web config, but Hosting doesn't serve it,
// so it is listed here by project. A project with no key yet runs without App
// Check, and nothing from reCAPTCHA is loaded.
const SITE_KEYS: Readonly<Record<string, string>> = {};

/** The site key of a project, or null when it has none. */
export function siteKeyFor(
  projectId: unknown,
  keys: Readonly<Record<string, string>> = SITE_KEYS,
): string | null {
  if (typeof projectId !== 'string' || !Object.hasOwn(keys, projectId)) return null;
  return keys[projectId] || null;
}

/** Starts App Check when the project serving the page has a site key. */
export function startAppCheck(app: FirebaseApp): void {
  const siteKey = siteKeyFor(app.options.projectId);
  if (siteKey === null) return;
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(siteKey),
    isTokenAutoRefreshEnabled: true,
  });
}
