import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Metadata } from 'next';
import { cacheLife } from 'next/cache';
import { ImageResponse } from 'next/og';
import { siteUrl } from '@/lib/site';
import { nameOf, placeOf } from './pages';
import { themeColours } from './theme-colours';
import type { DocsPage } from './source';

// What a docs page shows when it is shared: a picture of its title and
// group on the site's warm canvas, in the site's own font, made as the site
// is built; and the page's canonical address, always on the production host.
//
// The picture is drawn by next/og, which can read neither CSS nor the
// framework's font files (it takes TrueType, and the site's font is installed
// as WOFF2 only). So the colours are read out of app/theme.css as the picture
// is made, and Noto Sans, the site's font, is kept beside this file as
// TrueType, with its licence (OFL.txt).

export const SHARE_SIZE = { width: 1200, height: 630 };

/** The address of a page's share picture. */
export function shareImagePath(page: DocsPage): string {
  return `/docs/og/${nameOf(page)}`;
}

/** The share metadata of a docs page: its canonical address and its picture. */
export function shareMetadata(page: DocsPage): Metadata {
  const url = siteUrl(page.url);
  const image = { url: siteUrl(shareImagePath(page)), ...SHARE_SIZE, alt: page.data.title };
  return {
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      siteName: 'Offlane',
      url,
      title: page.data.title,
      description: page.data.description,
      images: [image],
    },
    twitter: { card: 'summary_large_image', images: [image] },
  };
}

const root = process.cwd();
const fontFile = (weight: string) => readFile(join(root, `lib/docs/fonts/NotoSans-${weight}.ttf`));

/** A page's share picture, as PNG. `place` is the line above the title, and
 *  `name` the one at the foot, which says whose page it is: the docs' by
 *  default, or the site's own for a page outside them. */
export async function shareImage(
  title: string,
  place: readonly string[],
  name = 'Offlane Docs',
): Promise<ArrayBuffer> {
  'use cache';
  cacheLife('max');
  const [css, regular, semiBold] = await Promise.all([
    readFile(join(root, 'app/theme.css'), 'utf8'),
    fontFile('Regular'),
    fontFile('SemiBold'),
  ]);
  const colour = themeColours(css, ['canvas', 'ink', 'ink-soft', 'brand', 'line']);
  const response = new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          background: colour.canvas,
          color: colour.ink,
          fontFamily: 'Noto Sans',
        }}
      >
        <div style={{ display: 'flex', fontSize: 34, color: colour['ink-soft'] }}>{place.join(' · ')}</div>
        <div
          style={{
            display: 'flex',
            fontSize: title.length > 28 ? 76 : 96,
            fontWeight: 600,
            lineHeight: 1.1,
            letterSpacing: '-0.02em',
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            fontSize: 34,
            borderTop: `2px solid ${colour.line}`,
            paddingTop: 32,
          }}
        >
          <div style={{ width: 22, height: 22, borderRadius: 11, background: colour.brand }} />
          <div style={{ display: 'flex', fontWeight: 600 }}>{name}</div>
        </div>
      </div>
    ),
    {
      ...SHARE_SIZE,
      fonts: [
        { name: 'Noto Sans', data: regular, weight: 400, style: 'normal' },
        { name: 'Noto Sans', data: semiBold, weight: 600, style: 'normal' },
      ],
    },
  );
  return response.arrayBuffer();
}

/** The words above a page's title in its picture: its group, and a tool's
 *  kind of file. */
export function sharePlace(page: DocsPage): string[] {
  return placeOf(page);
}
