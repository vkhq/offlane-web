// @ts-check
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { frontmatter } from 'fumadocs-core/content/md/frontmatter';
import { remarkGfm } from 'fumadocs-core/mdx-plugins/remark-gfm';
import { remarkHeading } from 'fumadocs-core/mdx-plugins/remark-heading';
import { remark } from 'remark';
import remarkMdx from 'remark-mdx';

// Reads a page of content/docs into what everything else needs from it: its
// frontmatter, its headings' ids, its links, the pictures and features it
// names, and its Markdown tree. It is plain JavaScript, so that the scripts in
// scripts/docs can run it with node alone, and the site's routes import the
// same file, so the two can never disagree about a page. Headings are given
// their ids by the same plugin the site compiles pages with.

/**
 * @typedef {import('mdast').Root} Root
 * @typedef {import('mdast').Nodes} Nodes
 * @typedef {{ type: string, name?: string | null, value?: unknown }} JsxAttribute
 */

/**
 * One page, as read.
 * @typedef {object} DocPage
 * @property {string} path Its path inside content/docs, such as (start)/install.mdx.
 * @property {string} url Its address, such as /docs/install.
 * @property {string} name The last part of its address, or index for /docs.
 * @property {string | null} group The group it is in, such as start or tools.
 * @property {string | null} kind For a tool's page, the kind of file, such as video.
 * @property {string} title
 * @property {string} description
 * @property {readonly string[]} covers The features it covers, from its frontmatter.
 * @property {boolean} draft
 * @property {readonly string[]} sections The ids of its headings, in order.
 * @property {readonly string[]} links The addresses it links to, in order.
 * @property {readonly string[]} shots The ids of the pictures it shows with <Shot>.
 * @property {readonly string[]} named The features it names in a block: <Feature id>,
 *   <OpenInOffline id> and <Options tool>.
 * @property {Readonly<Record<string, string | null>>} featureSections For each <Feature id>, the
 *   heading the feature's section starts at, or null for the top of the page.
 * @property {Root} tree Its body, parsed, with each heading's id set.
 */

/** The processor every page is read with: MDX, GitHub's tables and lists,
 *  and the site's own heading ids. */
const processor = remark().use(remarkMdx).use(remarkGfm).use(remarkHeading);

/** The address of the page a file in content/docs makes: the folders in
 *  brackets are groups, and are left out. (start)/index.mdx is /docs. */
export function urlOf(/** @type {string} */ path) {
  const parts = path
    .replace(/\.mdx?$/, '')
    .split('/')
    .filter((part) => !/^\(.*\)$/.test(part));
  if (parts.at(-1) === 'index') parts.pop();
  return parts.length === 0 ? '/docs' : `/docs/${parts.join('/')}`;
}

/** The group and, under Tools, the kind of file a page's folders put it in. */
function placeOf(/** @type {string} */ path) {
  const groups = path
    .split('/')
    .slice(0, -1)
    .map((part) => /^\((.+)\)$/.exec(part)?.[1])
    .filter((id) => id !== undefined);
  return { group: groups[0] ?? null, kind: groups[0] === 'tools' ? (groups[1] ?? null) : null };
}

/** A JSX element's attribute given as plain text, if it is. */
export function attribute(/** @type {Nodes} */ node, /** @type {string} */ name) {
  if (node.type !== 'mdxJsxFlowElement' && node.type !== 'mdxJsxTextElement') return undefined;
  for (const attr of /** @type {JsxAttribute[]} */ (node.attributes)) {
    if (attr.type === 'mdxJsxAttribute' && attr.name === name && typeof attr.value === 'string') {
      return attr.value;
    }
  }
  return undefined;
}

/** Whether a node is the JSX element <name>. */
export function isElement(/** @type {Nodes} */ node, /** @type {string} */ name) {
  return (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') && node.name === name;
}

/** A heading's id, as the heading plugin set it. */
export function headingId(/** @type {Nodes} */ node) {
  if (node.type !== 'heading') return undefined;
  const properties = /** @type {{ hProperties?: { id?: unknown } } | undefined} */ (node.data)?.hProperties;
  return typeof properties?.id === 'string' ? properties.id : undefined;
}

/**
 * Every node of a tree, depth first, in the order they are written.
 * @param {Nodes} node
 * @returns {Generator<Nodes>}
 */
export function* walk(node) {
  yield node;
  if ('children' in node) for (const child of node.children) yield* walk(child);
}

/** Parses a page's body, with its headings' ids set. */
export function parseBody(/** @type {string} */ content, /** @type {string} */ path = 'page.mdx') {
  const tree = processor.parse({ path, value: content });
  return /** @type {Root} */ (processor.runSync(tree, { path, value: content }));
}

/**
 * Where each <Feature id> on a page starts: the first heading inside it,
 * when it has one, or else the last heading before it. A link to the
 * feature then lands on a heading that is there whatever the block renders.
 * @param {Root} tree
 * @returns {Record<string, string | null>}
 */
function findFeatureSections(tree) {
  /** @type {Record<string, string | null>} */
  const found = {};
  /** @type {string | null} */
  let last = null;
  for (const node of walk(tree)) {
    const id = headingId(node);
    if (id !== undefined) last = id;
    if (!isElement(node, 'Feature')) continue;
    const feature = attribute(node, 'id');
    if (feature === undefined || Object.hasOwn(found, feature)) continue;
    let inside = null;
    for (const child of walk(node)) {
      const childId = headingId(child);
      if (childId !== undefined) {
        inside = childId;
        break;
      }
    }
    found[feature] = inside ?? last;
  }
  return found;
}

/** Reads one page's source. */
export function readPage(/** @type {string} */ path, /** @type {string} */ source) {
  const { data, content } = frontmatter(source);
  const fields = /** @type {Record<string, unknown>} */ (data ?? {});
  const tree = parseBody(content, path);
  const sections = [];
  const links = [];
  const shots = [];
  const named = [];
  for (const node of walk(tree)) {
    const id = headingId(node);
    if (id !== undefined) sections.push(id);
    if ((node.type === 'link' || node.type === 'definition') && node.url) links.push(node.url);
    const href = attribute(node, 'href');
    if (href !== undefined) links.push(href);
    const shot = isElement(node, 'Shot') ? attribute(node, 'id') : undefined;
    if (shot !== undefined) shots.push(shot);
    for (const [name, attr, prefix] of [
      ['Feature', 'id', ''],
      ['OpenInOffline', 'id', ''],
      ['Options', 'tool', 'tool:'],
    ]) {
      const value = isElement(node, name) ? attribute(node, attr) : undefined;
      if (value !== undefined) named.push(`${prefix}${value}`);
    }
  }
  const url = urlOf(path);
  const text = (/** @type {unknown} */ value) => (typeof value === 'string' ? value : '');
  /** @type {DocPage} */
  const page = {
    path,
    url,
    name: url === '/docs' ? 'index' : url.slice('/docs/'.length),
    ...placeOf(path),
    title: text(fields.title),
    description: text(fields.description),
    covers: Array.isArray(fields.covers) ? fields.covers.map(String) : [],
    draft: fields.draft === true,
    sections,
    links,
    shots,
    named: [...new Set(named)],
    featureSections: findFeatureSections(tree),
    tree,
  };
  return page;
}

/** The paths of every page in a content/docs folder, in order. Pages are
 *  .mdx files only; README.md there is for authors, as in source.ts. */
export function listPages(/** @type {string} */ dir) {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.mdx$/.test(path))
    .map((path) => path.split('\\').join('/'))
    .sort();
}

/** Reads every page in a content/docs folder. */
export function readPages(/** @type {string} */ dir) {
  return listPages(dir).map((path) => readPage(path, readFileSync(join(dir, path), 'utf8')));
}
