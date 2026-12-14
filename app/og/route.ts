import { shareImage } from '@/lib/docs/share';
import { HEADLINE } from '../home';

// /og: the picture the home page shows when it is shared, drawn as the docs'
// pages' are (see lib/docs/share.tsx), with the page's headline as its title
// and the site's name at its foot. It is made once, as the site is built.
// The home page's metadata points here, rather than an opengraph-image file
// beside the page, as such a file would be shared by every page under it.

export async function GET() {
  return new Response(await shareImage(HEADLINE, ['For your Mac'], 'Offlane'), {
    headers: { 'Content-Type': 'image/png' },
  });
}
