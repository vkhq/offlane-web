import { nameOf, pageByName } from '@/lib/docs/pages';
import { shareImage, sharePlace } from '@/lib/docs/share';
import { source } from '@/lib/docs/source';

// /docs/og/<name>: the picture a docs page shows when it is shared, made for
// every page as the site is built. The page's own metadata points here (see
// lib/docs/share.tsx): an image file can't sit inside the pages' catch-all
// folder.

export function generateStaticParams() {
  return source.getPages().map((page) => ({ name: nameOf(page) }));
}

export async function GET(_request: Request, { params }: RouteContext<'/docs/og/[name]'>) {
  const { name } = await params;
  const page = pageByName(name);
  if (!page) return new Response('Not found\n', { status: 404, headers: { 'Content-Type': 'text/plain' } });
  return new Response(await shareImage(page.data.title, sharePlace(page)), {
    headers: { 'Content-Type': 'image/png' },
  });
}
