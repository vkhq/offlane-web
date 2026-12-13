import { createFromSource } from 'fumadocs-core/search/server';
import { source } from '@/lib/docs/source';

// The search index of every page, built once with the site and fetched by the
// search box, which then searches in the browser. Drafts are already out of
// `source` where they aren't shown, so they are out of the index too.

export const GET = createFromSource(source).staticGET;
