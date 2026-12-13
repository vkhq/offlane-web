import { SITE } from './docs/markdown.mjs';

// The site's own address, and whether this deployment is the one people are
// meant to find. Only production is: a preview or staging deployment, a
// local build and `next dev` all tell search engines to stay away, so that
// none of them is ever listed in place of the real site.

export { SITE };

/** Whether this is the production deployment. Vercel names the production
 *  deployment's environment 'production'; everything else isn't. */
export function isProduction(vercelEnv: string | undefined = process.env.VERCEL_ENV): boolean {
  return vercelEnv === 'production';
}

/** An address on the site made whole, on its production host, as canonical
 *  addresses, the sitemap and share links give it. */
export function siteUrl(path: string): string {
  return path === '/' ? `${SITE}/` : `${SITE}${path}`;
}
