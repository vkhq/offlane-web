import { placeOf, searchTextOf } from '@/lib/docs/pages';
import type { SearchRecords } from '@/lib/docs/search/records';
import { source } from '@/lib/docs/source';

// What the search box searches, made once with the site: each page's title,
// description, place, headings and text, read from its file with the docs'
// blocks put into words (a <Keys> block's keys, an <Options> table's
// options), so that what a reader sees is what they can find, and no markup
// is. The box builds its index from these in the reader's browser (see
// lib/docs/search), which is why these are records rather than an index:
// they are a fifth of the size to download. Drafts are already out of
// `source` where they aren't shown, so they are out of these too.

export async function GET() {
  const pages = await Promise.all(
    source.getPages().map(async (page) => {
      const { headings, contents } = await searchTextOf(page.path);
      return {
        url: page.url,
        title: page.data.title,
        description: page.data.description,
        breadcrumbs: placeOf(page),
        headings: headings.map(({ id, content }) => ({ id, content })),
        texts: contents.map(({ heading, content }) => (heading ? { heading, content } : { content })),
      };
    }),
  );
  const records: SearchRecords = { v: 1, pages };
  return Response.json(records);
}
