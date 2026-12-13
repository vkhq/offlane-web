import { compile } from '@mdx-js/mdx';
import { frontmatter } from 'fumadocs-core/content/md/frontmatter';
import { remarkHeading } from 'fumadocs-core/mdx-plugins/remark-heading';
import { remarkGfm } from 'fumadocs-core/mdx-plugins/remark-gfm';
import { getSlugs } from 'fumadocs-core/source';

// Checks that every link from one docs page to another leads somewhere: the
// page exists (and will exist in production, so not a draft linked from a
// page that isn't), and the #section it names is a heading on that page. A
// page is read with the same heading plugin the site compiles it with, so a
// section's id is worked out exactly as the site works it out.

/** One page, as the checks need it. */
export interface DocFile {
  /** Its path inside content/docs, such as (start)/install.mdx. */
  readonly path: string;
  /** Its address, such as /docs/install. */
  readonly url: string;
  readonly draft: boolean;
  /** The features it covers, from its frontmatter. */
  readonly covers: readonly string[];
  /** The ids of its headings, which a link's #section can name. */
  readonly sections: readonly string[];
  /** The addresses it links to, in the order they appear. */
  readonly links: readonly string[];
}

/** The address of the page a file in content/docs makes, as the site's
 *  loader makes it: the bracketed group folders are left out. */
export function urlOf(path: string): string {
  const slugs = getSlugs(path);
  return slugs.length === 0 ? '/docs' : `/docs/${slugs.join('/')}`;
}

interface MdastNode {
  type: string;
  url?: string;
  attributes?: { type: string; name?: string; value?: unknown }[];
  children?: MdastNode[];
}

/** Every link in a Markdown tree: links and their definitions, and any
 *  `href` given to a component as plain text. */
function collectLinks(node: MdastNode, into: string[]): void {
  if ((node.type === 'link' || node.type === 'definition') && node.url) into.push(node.url);
  if (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') {
    for (const attribute of node.attributes ?? []) {
      if (attribute.type === 'mdxJsxAttribute' && attribute.name === 'href') {
        if (typeof attribute.value === 'string') into.push(attribute.value);
      }
    }
  }
  for (const child of node.children ?? []) collectLinks(child, into);
}

/** Reads one page's source: its frontmatter, sections and links. */
export async function readDocFile(path: string, source: string): Promise<DocFile> {
  const { data, content } = frontmatter(source);
  const fields = (data ?? {}) as { draft?: unknown; covers?: unknown };
  const links: string[] = [];
  const compiled = await compile(
    { path, value: content },
    {
      remarkPlugins: [
        remarkGfm,
        remarkHeading,
        () => (tree: MdastNode) => collectLinks(tree, links),
      ],
    },
  );
  const toc = (compiled.data.toc ?? []) as { url: string }[];
  return {
    path,
    url: urlOf(path),
    draft: fields.draft === true,
    covers: Array.isArray(fields.covers) ? fields.covers.map(String) : [],
    sections: toc.map(({ url }) => url.replace(/^#/, '')),
    links,
  };
}

/** A link's address and section, split, with escapes undone. */
function split(href: string): { path: string; hash: string | null } {
  const at = href.indexOf('#');
  const path = (at === -1 ? href : href.slice(0, at)).replace(/\?.*$/, '');
  const hash = at === -1 ? null : href.slice(at + 1);
  const decode = (value: string) => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };
  return { path: decode(path), hash: hash === null ? null : decode(hash) };
}

/**
 * What is wrong with the links between `files`, one line each, naming the
 * page and the link; empty when every link is good. Links that leave /docs
 * aren't followed, but one to /api is an error: the site hands all of /api
 * to another server, so nothing in the docs may depend on it.
 */
export function checkLinks(files: readonly DocFile[]): string[] {
  const byUrl = new Map(files.map((file) => [file.url, file]));
  const covered = new Set(files.flatMap((file) => (file.draft ? [] : file.covers)));
  const problems: string[] = [];

  for (const file of files) {
    for (const href of file.links) {
      const problem = checkLink(file, href, byUrl, covered);
      if (problem) problems.push(`${file.path}: ${href} ${problem}`);
    }
  }
  return problems;
}

function checkLink(
  from: DocFile,
  href: string,
  byUrl: ReadonlyMap<string, DocFile>,
  covered: ReadonlySet<string>,
): string | null {
  const { path, hash } = split(href);
  if (path === '/api' || path.startsWith('/api/')) {
    return 'leads to /api, which the site passes to another server';
  }
  // A link to a section of the page it is on.
  if (path === '') return hash === null || from.sections.includes(hash) ? null : 'names no heading on this page';
  if (path !== '/docs' && !path.startsWith('/docs/')) return null;

  if (path === '/docs/search') return null;
  if (path.startsWith('/docs/go/')) {
    const id = path.slice('/docs/go/'.length);
    return covered.has(id) ? null : `names a feature that no page (other than a draft) covers`;
  }

  const target = byUrl.get(path.endsWith('.md') ? path.slice(0, -'.md'.length) : path.replace(/\/$/, ''));
  if (!target) return 'leads to no page';
  if (target.draft && !from.draft) return 'leads to a draft, which production leaves out';
  if (hash !== null && hash !== '' && !target.sections.includes(hash)) {
    return `names no heading on ${target.url}`;
  }
  return null;
}
