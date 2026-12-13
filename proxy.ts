import { NextResponse, type NextRequest } from 'next/server';
import moved from '@/content/moved.json';
import { routeDocs } from '@/lib/docs/known';
import { source } from '@/lib/docs/source';
import { isProduction } from '@/lib/site';

// Runs before every request for a page of the site, for two reasons.
//
// Under /docs: a docs page is streamed, so its status is sent as 200 before
// the page finds out whether it exists; this looks the address up among the
// pages first, and sends one that isn't there to app/docs/not-found, which
// was answered with a 404 when it was built. A status given to the rewrite
// itself would be ignored. It also serves a page's Markdown and sends a
// renamed page on to its new name. See lib/docs/known.ts.
//
// Everywhere but production: every answer says X-Robots-Tag: noindex, so
// that a preview is never listed by a search engine. The sign-in pages, /api
// and Firebase's sign-in helper (/__/auth) are left out of the matcher: their
// headers are set in next.config.ts alone, and /api and /__/auth belong to
// other servers.

const pages = new Set(source.getPages().map((page) => page.url));
const movedPages: Readonly<Record<string, string>> = moved.pages;

function docs(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  if (pathname !== '/docs' && !pathname.startsWith('/docs/')) return NextResponse.next();
  const route = routeDocs(pathname, pages, movedPages);
  if (route.type === 'next') return NextResponse.next();
  if (route.type === 'rewrite') return NextResponse.rewrite(new URL(route.to, request.url));
  return NextResponse.redirect(new URL(`${route.to}${search}`, request.url), 308);
}

export function proxy(request: NextRequest) {
  const response = docs(request);
  if (!isProduction()) response.headers.set('X-Robots-Tag', 'noindex');
  return response;
}

export const config = {
  matcher: ['/((?!_next/|api/|__/|sign-in|account|desktop/).*)'],
};
