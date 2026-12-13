import { NextResponse, type NextRequest } from 'next/server';
import { decide, NOT_FOUND_PATH } from '@/lib/docs/known';
import { source } from '@/lib/docs/source';

// Runs before every request under /docs. A docs page is streamed, so its
// status is sent as 200 before the page finds out whether it exists; this
// looks the address up among the pages first, and sends one that isn't there
// to app/docs/not-found, which was answered with a 404 when it was built. A
// status given to the rewrite itself would be ignored. See lib/docs/known.ts.

const pages = new Set(source.getPages().map((page) => page.url));

export function proxy(request: NextRequest) {
  if (decide(request.nextUrl.pathname, pages) === 'continue') return NextResponse.next();
  return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url));
}

export const config = {
  matcher: ['/docs', '/docs/:path*'],
};
