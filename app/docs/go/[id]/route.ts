import { allFeatures } from '@/lib/docs/features';
import { goTarget, movedFeatures } from '@/lib/docs/pages';

// /docs/go/<feature id>: where the app's help links lead. Each sends the
// reader on (307, so that the answer can change as pages are rewritten) to
// the page covering the feature, at the section about it where there is one.
// The app links here from every version it has shipped, so an id never stops
// working: an old one is followed through content/moved.json, and one that
// is unknown, or that no page covers yet, leads to the docs' first page.

export function generateStaticParams() {
  const ids = [...allFeatures().map(({ id }) => id), ...Object.keys(movedFeatures)];
  return [...new Set(ids)].map((id) => ({ id }));
}

export async function GET(_request: Request, { params }: RouteContext<'/docs/go/[id]'>) {
  const { id } = await params;
  return new Response(null, { status: 307, headers: { Location: await goTarget(id) } });
}
