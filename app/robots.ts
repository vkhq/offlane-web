import type { MetadataRoute } from 'next';
import { isProduction, siteUrl } from '@/lib/site';

// What search engines may read. Production lets them read the site but for
// the pages that are only for the app (sign-in, account) and /api; every
// other deployment asks them to read nothing, as its pages' X-Robots-Tag
// header does too (see proxy.ts).

export default function robots(): MetadataRoute.Robots {
  if (!isProduction()) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/sign-in', '/account', '/desktop/'] },
    sitemap: siteUrl('/sitemap.xml'),
  };
}
