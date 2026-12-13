import type { MetadataRoute } from 'next';
import { isDraft } from '@/lib/docs/drafts';
import { source } from '@/lib/docs/source';
import { siteUrl } from '@/lib/site';

// The public site, for search engines: the home page, the privacy and terms
// pages, and every page of the manual but drafts. The sign-in and account
// pages are left out; they are for the app, not for finding. Addresses are on
// the production host, whichever deployment this is.

/** The pages outside /docs that are meant to be found. */
const PAGES = ['/', '/privacy', '/terms'];

export default function sitemap(): MetadataRoute.Sitemap {
  const docs = source
    .getPages()
    .filter((page) => !isDraft(page.data))
    .map((page) => page.url);
  return [...PAGES, ...docs].map((path) => ({ url: siteUrl(path) }));
}
