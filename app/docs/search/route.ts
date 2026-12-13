import { createFromSource } from 'fumadocs-core/search/server';
import { placeOf, searchTextOf } from '@/lib/docs/pages';
import { source } from '@/lib/docs/source';

// The search index of every page, built once with the site and fetched by the
// search box, which then searches in the browser. Drafts are already out of
// `source` where they aren't shown, so they are out of the index too. Each
// page is indexed by its title, description, headings and text, read from its
// file with the docs' blocks put into words (a <Keys> block's keys, an
// <Options> table's options), so that what a reader sees is what they can
// find, and no markup is.

export const GET = createFromSource(source, {
  buildIndex: async (page) => ({
    id: page.url,
    url: page.url,
    title: page.data.title,
    description: page.data.description,
    breadcrumbs: placeOf(page),
    structuredData: await searchTextOf(page.path),
  }),
}).staticGET;
