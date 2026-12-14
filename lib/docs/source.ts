import { loader, type LoaderPlugin } from 'fumadocs-core/source';
import { defineDocs } from 'fumadocs-mdx/macro';
import { isDraft, showsDrafts } from './drafts';
import { frontmatterSchema } from './frontmatter';
import { sidebarPlugin } from './tree';

// The docs' pages, read from content/docs as the site is built. Every file is
// checked against the frontmatter schema here, so one that isn't valid stops
// the build with its name. Only .mdx files are pages, so that README.md, the
// house style for the people who write them, stays out of the manual.

export const docs = defineDocs({
  dir: 'content/docs',
  docs: { schema: frontmatterSchema, files: ['**/*.mdx'] },
});

/** Leaves the drafts out of everything, where they aren't to be shown: the
 *  pages, and so the sidebar, search and the addresses that are built. */
function dropDrafts(): LoaderPlugin {
  return {
    name: 'offlane:drafts',
    transformStorage({ storage }) {
      if (showsDrafts()) return;
      for (const path of storage.getFiles()) {
        const file = storage.read(path);
        if (file?.format === 'page' && isDraft(file.data as { draft?: boolean })) {
          storage.delete(path);
        }
      }
    },
  };
}

export const source = loader(docs.toFumadocsSource(), {
  baseUrl: '/docs',
  plugins: [dropDrafts(), sidebarPlugin()],
});

export type DocsPage = (typeof source)['$inferPage'];
