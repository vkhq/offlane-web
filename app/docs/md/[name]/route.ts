import { markdownOf, nameOf, pageByName } from '@/lib/docs/pages';
import { source } from '@/lib/docs/source';
import { siteUrl } from '@/lib/site';

// A page as Markdown, at /docs/<name>.md (and the Introduction's at
// /docs/index.md): proxy.ts sends those addresses here, since a route can't
// be named for part of a segment. Each is made as the site is built.

export function generateStaticParams() {
  return source.getPages().map((page) => ({ name: nameOf(page) }));
}

export async function GET(_request: Request, { params }: RouteContext<'/docs/md/[name]'>) {
  const { name } = await params;
  const page = pageByName(name);
  if (!page) {
    return new Response(`There is no page called ${name}.\n`, {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  return new Response(await markdownOf(page.path), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      // The page itself is the one to list, not its Markdown.
      Link: `<${siteUrl(page.url)}>; rel="canonical"`,
    },
  });
}
