// @ts-check
import { remarkGfm } from 'fumadocs-core/mdx-plugins/remark-gfm';
import { remark } from 'remark';
import { attribute, headingId, isElement } from './read.mjs';

// A page as plain Markdown, for /docs/<name>.md, llms-full.txt and the Copy
// Page button, and as plain text, for the search index. The docs' blocks
// become what they say in words: <Keys> its keys, <Options> a table, <Shot>
// its alt text in italics, <Needs> a line, <Note> and <Warning> a quote and
// <Steps> a numbered list. <OpenInOffline> is a button in the app, and so is
// left out. Any other block is replaced by what it wraps, so no tag is left
// for a reader to stumble over.

/**
 * @typedef {import('mdast').Root} Root
 * @typedef {import('mdast').Nodes} Nodes
 * @typedef {import('mdast').RootContent} RootContent
 * @typedef {import('mdast').PhrasingContent} PhrasingContent
 * @typedef {import('mdast').TableRow} TableRow
 * @typedef {{ key: string, label: string, kind: string, value?: unknown, choices?: string[] }} Option
 * @typedef {(id: string) => { options?: readonly Option[] } | undefined} FeatureLookup
 * @typedef {import('./read.mjs').DocPage} DocPage
 */

/** The site's own address, which every link in the Markdown is made absolute
 *  against, since the Markdown is read away from the site. */
export const SITE = 'https://www.offlane.app';

/** The nodes whose children are words in a line, rather than blocks. */
const PHRASING_PARENTS = new Set(['paragraph', 'heading', 'emphasis', 'strong', 'delete', 'link', 'linkReference', 'tableCell']);

/**
 * The text of a node and all that is in it, with no markup.
 * @param {Nodes} node
 * @returns {string}
 */
export function textOf(node) {
  if (node.type === 'text' || node.type === 'inlineCode' || node.type === 'code') return node.value;
  if (node.type === 'break') return ' ';
  if ('children' in node) return node.children.map((/** @type {Nodes} */ child) => textOf(child)).join('');
  return '';
}

/** A name in a block's attribute, such as screen-recording, in words:
 *  Screen Recording. */
function words(/** @type {string} */ value) {
  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');
}

/** "a", "a and b", "a, b and c". */
function list(/** @type {string[]} */ items) {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/** What a <Needs> block says, as one line. */
export function needsLine(/** @type {Nodes} */ node) {
  const parts = [];
  const macos = attribute(node, 'macos');
  const toolkit = attribute(node, 'toolkit');
  const permission = attribute(node, 'permission');
  if (macos) parts.push(`macOS ${macos} or later`);
  if (toolkit) parts.push(`the ${words(toolkit)} toolkit`);
  if (permission) parts.push(`the ${words(permission)} permission`);
  return parts.length === 0 ? '' : `Needs ${list(parts)}.`;
}

/**
 * An option's value as a reader would see it.
 * @param {unknown} value
 * @returns {string}
 */
function shown(value) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  if (Array.isArray(value)) return value.map(shown).join(', ');
  return typeof value === 'object' ? '' : String(value);
}

/** A table of a tool's options, from content/features.json: each option's
 *  name, what it starts as, and the choices it offers. */
export function optionsTable(/** @type {readonly Option[]} */ options) {
  const text = (/** @type {string} */ value) => [{ type: /** @type {const} */ ('text'), value }];
  /** @type {(cells: string[]) => TableRow} */
  const row = (cells) => ({
    type: 'tableRow',
    children: cells.map((cell) => ({ type: 'tableCell', children: text(cell) })),
  });
  return /** @type {import('mdast').Table} */ ({
    type: 'table',
    align: [null, null, null],
    children: [
      row(['Option', 'Starts as', 'Choices']),
      ...options.map((option) => row([option.label, shown(option.value), (option.choices ?? []).join(', ')])),
    ],
  });
}

/** A link's address made whole, so that it works away from the site. */
function absolute(/** @type {string} */ url) {
  return url.startsWith('/') && !url.startsWith('//') ? `${SITE}${url}` : url;
}

/** Whether a paragraph is left with nothing to say, once blocks in it that
 *  say nothing have been taken out. */
function isEmpty(/** @type {Nodes} */ node) {
  return node.type === 'paragraph' && textOf(node).trim() === '' && !node.children.some((child) => child.type === 'image');
}

/**
 * One node, as the plain nodes that stand for it.
 * @param {Nodes} node
 * @param {boolean} inline Whether it sits in a line of words, rather than among blocks.
 * @param {FeatureLookup} getFeature
 * @returns {Nodes[]}
 */
function convert(node, inline, getFeature) {
  switch (node.type) {
    case 'mdxjsEsm':
    case 'mdxFlowExpression':
    case 'mdxTextExpression':
      return [];
    case 'mdxJsxFlowElement':
    case 'mdxJsxTextElement':
      return convertElement(node, inline, getFeature);
    case 'link':
      return [{ ...node, url: absolute(node.url), children: /** @type {PhrasingContent[]} */ (convertAll(node.children, true, getFeature)) }];
    case 'definition':
      return [{ ...node, url: absolute(node.url) }];
    case 'paragraph': {
      // A block written on one line, such as <Warning>Careful.</Warning>,
      // is read as words in a paragraph; it is still a block.
      const element = loneElement(node);
      if (element) return convertElement(element, false, getFeature);
      return [trimEdges(withChildren(node, getFeature))];
    }
    case 'heading':
      return [trimEdges(withChildren(node, getFeature))];
    default:
      return [withChildren(node, getFeature)];
  }
}

/** The blocks that stand on a line of their own however they are written. */
const BLOCKS = new Set(['Note', 'Warning', 'Steps', 'Options', 'Shot', 'Needs', 'Feature', 'OpenInOffline']);

/** The one block a paragraph holds and nothing else, if it does. */
function loneElement(/** @type {import('mdast').Paragraph} */ node) {
  const meaningful = node.children.filter((child) => !(child.type === 'text' && child.value.trim() === ''));
  const only = meaningful.length === 1 ? meaningful[0] : undefined;
  return only?.type === 'mdxJsxTextElement' && only.name !== null && BLOCKS.has(only.name) ? only : undefined;
}

/** A line of words without the spaces a block taken out of either end of it
 *  leaves behind. */
function trimEdges(/** @type {Nodes} */ node) {
  if (!('children' in node)) return node;
  // Words either side of something taken out are joined, with one space
  // between them rather than the two the gap left.
  const merged = /** @type {Nodes[]} */ ([]);
  for (const child of /** @type {Nodes[]} */ (node.children)) {
    const before = merged.at(-1);
    if (child.type === 'text' && before?.type === 'text') before.value += child.value;
    else merged.push(child.type === 'text' ? { ...child } : child);
  }
  for (const child of merged) if (child.type === 'text') child.value = child.value.replace(/ {2,}/g, ' ');
  /** @type {{ children: unknown[] }} */ (node).children = merged;
  const children = merged;
  const first = children[0];
  const last = children.at(-1);
  if (first?.type === 'text') first.value = first.value.trimStart();
  if (last?.type === 'text') last.value = last.value.trimEnd();
  return node;
}

/** A node with its children converted, and those that say nothing dropped. */
function withChildren(/** @type {Nodes} */ node, /** @type {FeatureLookup} */ getFeature) {
  if (!('children' in node)) return { ...node };
  const inline = PHRASING_PARENTS.has(node.type);
  const children = convertAll(node.children, inline, getFeature);
  return /** @type {Nodes} */ ({ ...node, children });
}

/** Many nodes, converted. Among blocks, words left on their own (from a
 *  block that held only words) are put in a paragraph of their own. */
function convertAll(/** @type {readonly Nodes[]} */ nodes, /** @type {boolean} */ inline, /** @type {FeatureLookup} */ getFeature) {
  const converted = nodes.flatMap((child) => convert(child, inline, getFeature));
  if (inline) return converted;
  /** @type {Nodes[]} */
  const blocks = [];
  /** @type {PhrasingContent[]} */
  let words = [];
  const flush = () => {
    if (words.length > 0) blocks.push(trimEdges({ type: 'paragraph', children: words }));
    words = [];
  };
  for (const node of converted) {
    if (isPhrasing(node)) words.push(node);
    else {
      flush();
      blocks.push(node);
    }
  }
  flush();
  return blocks.filter((child) => !isEmpty(child));
}

const PHRASING = new Set([
  'text', 'emphasis', 'strong', 'delete', 'inlineCode', 'break', 'link', 'linkReference', 'image',
  'imageReference', 'footnoteReference', 'mdxJsxTextElement', 'mdxTextExpression',
]);

/**
 * Whether a node belongs in a line of words rather than among blocks.
 * @param {Nodes} node
 * @returns {node is PhrasingContent}
 */
function isPhrasing(node) {
  return PHRASING.has(node.type);
}

/** Words, as a block or within a line, as the place needs. */
function inPlace(/** @type {PhrasingContent[]} */ phrasing, /** @type {boolean} */ inline) {
  if (phrasing.length === 0) return [];
  return inline ? phrasing : [/** @type {Nodes} */ ({ type: 'paragraph', children: phrasing })];
}

/**
 * A block, as the plain nodes that say what it says.
 * @param {import('mdast-util-mdx-jsx').MdxJsxFlowElement | import('mdast-util-mdx-jsx').MdxJsxTextElement} node
 * @param {boolean} inline
 * @param {FeatureLookup} getFeature
 * @returns {Nodes[]}
 */
function convertElement(node, inline, getFeature) {
  const children = /** @type {Nodes[]} */ (node.children);
  switch (node.name) {
    case 'Keys':
      return inPlace([{ type: 'text', value: textOf(node) }], inline);
    case 'Shot': {
      const alt = attribute(node, 'alt') ?? '';
      return alt ? inPlace([{ type: 'emphasis', children: [{ type: 'text', value: alt }] }], inline) : [];
    }
    case 'Needs': {
      const line = needsLine(node);
      return line ? inPlace([{ type: 'text', value: line }], inline) : [];
    }
    case 'OpenInOffline':
      return [];
    case 'Options': {
      const tool = attribute(node, 'tool');
      const options = tool === undefined ? undefined : getFeature(`tool:${tool}`)?.options;
      return options && options.length > 0 && !inline ? [optionsTable(options)] : [];
    }
    case 'Note':
    case 'Warning': {
      if (inline) return convertAll(children, true, getFeature);
      const blocks = convertAll(children, false, getFeature);
      /** @type {PhrasingContent[]} */
      const label = [{ type: 'strong', children: [{ type: 'text', value: `${node.name}:` }] }, { type: 'text', value: ' ' }];
      const first = blocks[0];
      if (first?.type === 'paragraph') first.children.unshift(...label);
      else blocks.unshift({ type: 'paragraph', children: label.slice(0, 1) });
      return [/** @type {Nodes} */ ({ type: 'blockquote', children: blocks })];
    }
    case 'Steps': {
      const steps = children.filter((child) => isElement(child, 'Step'));
      if (inline || steps.length === 0) return convertAll(children, inline, getFeature);
      return [
        /** @type {Nodes} */ ({
          type: 'list',
          ordered: true,
          start: 1,
          spread: false,
          children: steps.map((step) => {
            const title = attribute(step, 'title');
            const body = convertAll(/** @type {Nodes[]} */ ('children' in step ? step.children : []), false, getFeature);
            if (title) body.unshift({ type: 'paragraph', children: [{ type: 'strong', children: [{ type: 'text', value: title }] }] });
            return { type: 'listItem', spread: false, children: body };
          }),
        }),
      ];
    }
    default: {
      // A block the docs don't know of, or one such as <Feature> or <Step>
      // that only wraps what is in it: what it wraps, and a link where it
      // gave one.
      const href = attribute(node, 'href');
      const title = attribute(node, 'title');
      const inner = convertAll(children, inline, getFeature);
      if (href && title) {
        /** @type {PhrasingContent} */
        const link = { type: 'link', url: absolute(href), children: [{ type: 'text', value: title }] };
        return [...inPlace([link], inline), ...inner];
      }
      return inner;
    }
  }
}

/** A page's body as plain Markdown nodes: no blocks, no expressions. */
export function plainTree(/** @type {Root} */ tree, /** @type {FeatureLookup} */ getFeature) {
  return /** @type {Root} */ ({ type: 'root', children: convertAll(tree.children, false, getFeature) });
}

const stringifier = remark()
  .use(remarkGfm)
  .data('settings', { bullet: '-', emphasis: '*', strong: '*', rule: '-', fences: true, listItemIndent: 'one' });

/** A page as Markdown: its title, what it is about, then its body. */
export function pageMarkdown(
  /** @type {Pick<DocPage, 'title' | 'description' | 'tree'>} */ page,
  /** @type {FeatureLookup} */ getFeature,
) {
  const body = stringifier.stringify(plainTree(page.tree, getFeature)).trim();
  return `# ${page.title}\n\n${page.description}\n${body ? `\n${body}\n` : ''}`;
}

/** The names of any tags left in Markdown, outside its code. For tests: the
 *  answer should always be empty. */
export function leftoverTags(/** @type {string} */ markdown) {
  const prose = markdown.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  return [...prose.matchAll(/<\/?([A-Za-z][\w.]*)[^>]*>/g)].map((match) => match[1]);
}

/**
 * A page's text for the search index, as the search engine takes it: its
 * headings with their ids, and each paragraph, list item, table row and
 * piece of code with the heading it is under. The blocks' words are in it;
 * their markup isn't.
 * @param {Root} tree
 * @param {FeatureLookup} getFeature
 */
export function searchData(tree, getFeature) {
  /** @type {{ id: string, content: string }[]} */
  const headings = [];
  /** @type {{ heading: string | undefined, content: string }[]} */
  const contents = [];
  /** @type {string | undefined} */
  let heading;
  const visit = (/** @type {Nodes} */ node) => {
    const id = headingId(node);
    if (id !== undefined) {
      heading = id;
      headings.push({ id, content: textOf(node).trim() });
      return;
    }
    if (node.type === 'table') {
      // The first row names the columns, which says nothing to search for.
      for (const row of node.children.slice(1)) visit(row);
      return;
    }
    if (node.type === 'paragraph' || node.type === 'code' || node.type === 'tableRow') {
      const content =
        node.type === 'tableRow'
          ? node.children.map((cell) => textOf(cell).trim()).filter(Boolean).join(', ')
          : textOf(node).replace(/\s+/g, ' ').trim();
      if (content) contents.push({ heading, content });
      return;
    }
    if ('children' in node) for (const child of node.children) visit(/** @type {Nodes} */ (child));
  };
  visit(plainTree(tree, getFeature));
  return { headings, contents };
}
