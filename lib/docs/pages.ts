import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cacheLife } from 'next/cache';
import type { Folder, Node } from 'fumadocs-core/page-tree';
import moved from '@/content/moved.json';
import { getFeature } from './features';
import { GROUPS, TOOL_KINDS } from './groups';
import { pageMarkdown, searchData } from './markdown.mjs';
import { followMoves } from './moves.mjs';
import { readPage } from './read.mjs';
import { source, type DocsPage } from './source';

// What the routes around the pages need from them, read from their files in
// content/docs: each page's Markdown, its text for search, the lists for
// language models, and which page and section covers each feature. All of it
// is worked out as the site is built and kept; the files are read again only
// if the host ever builds one of these afresh, which is why next.config.ts
// has them traced into the server's bundle.

const CONTENT = join(process.cwd(), 'content/docs');

/** A page's file, read. Drafts are already out of `source` where they aren't
 *  shown, so a page passed here is one that is meant to be read. */
async function read(path: string) {
  return readPage(path, await readFile(join(CONTENT, path), 'utf8'));
}

/** A page by its name as it appears in its address: install for
 *  /docs/install, and index for /docs itself. */
export function pageByName(name: string): DocsPage | undefined {
  return source.getPage(name === 'index' ? [] : [name]);
}

/** A page's name, as pageByName takes it. */
export function nameOf(page: DocsPage): string {
  return page.slugs.length === 0 ? 'index' : page.slugs.join('/');
}

/** A page as plain Markdown, with no tags left in it. */
export async function markdownOf(path: string): Promise<string> {
  'use cache';
  cacheLife('max');
  return pageMarkdown(await read(path), getFeature);
}

/** A page's headings and text for the search index, with the blocks' words
 *  in it and no markup. */
export async function searchTextOf(path: string) {
  'use cache';
  cacheLife('max');
  return searchData((await read(path)).tree, getFeature);
}

/** The group a page is in, and under Tools the kind of file, in words: such
 *  as ['Launcher'] or ['Tools', 'Video']. */
export function placeOf(page: DocsPage): string[] {
  const [group, kind] = page.path
    .split('/')
    .slice(0, -1)
    .map((part) => /^\((.+)\)$/.exec(part)?.[1]);
  const names = [GROUPS.find(({ id }) => id === group)?.name];
  if (group === 'tools') names.push(TOOL_KINDS.find(({ id }) => id === kind)?.name);
  return names.filter((name): name is string => name !== undefined);
}

export interface Section {
  /** The heading, such as Launcher or Tools: Video. */
  readonly heading: string;
  readonly pages: readonly DocsPage[];
}

/** The pages in the sidebar's order, under the sidebar's headings: a tool's
 *  kind of file is part of its heading. */
export function pagesInOrder(): Section[] {
  const sections: { heading: string; pages: DocsPage[] }[] = [];
  const add = (heading: string, page: DocsPage | undefined) => {
    if (!page) return;
    const last = sections.at(-1);
    if (last?.heading === heading) last.pages.push(page);
    else sections.push({ heading, pages: [page] });
  };
  const visit = (nodes: readonly Node[], heading: string) => {
    for (const node of nodes) {
      if (node.type === 'separator') heading = typeof node.name === 'string' ? node.name : heading;
      else if (node.type === 'page') add(heading, source.getNodePage(node));
      else visitFolder(node, heading);
    }
  };
  const visitFolder = (folder: Folder, heading: string) => {
    const inner = typeof folder.name === 'string' ? `${heading}: ${folder.name}` : heading;
    visit(folder.index ? [folder.index, ...folder.children] : folder.children, inner);
  };
  visit(source.getPageTree().children, 'Offlane Docs');
  return sections;
}

/**
 * Where /docs/go/<id> leads for each feature a page covers: the page, and
 * the section a <Feature id> block on it starts at, where there is one. The
 * page whose covers name the feature comes first; failing that, a page with a
 * <Feature> block for it.
 */
export async function featureTargets(): Promise<Record<string, string>> {
  'use cache';
  cacheLife('max');
  const targets: Record<string, string> = {};
  const wrapped: Record<string, string> = {};
  for (const page of source.getPages()) {
    const doc = await read(page.path);
    const at = (id: string) => {
      const section = doc.featureSections[id];
      return section ? `${page.url}#${section}` : page.url;
    };
    for (const id of doc.covers) targets[id] ??= at(id);
    for (const id of Object.keys(doc.featureSections)) wrapped[id] ??= at(id);
  }
  return { ...wrapped, ...targets };
}

/** Old feature ids, each with the id that took its place. */
export const movedFeatures: Readonly<Record<string, string>> = moved.features;

/** Where /docs/go/<id> leads: the page and section covering the feature, by
 *  its id now if it has changed, or else the docs' first page. */
export async function goTarget(id: string): Promise<string> {
  const now = followMoves(id, movedFeatures);
  // An id that is no feature is answered without reading any page.
  if (!getFeature(now)) return '/docs';
  return (await featureTargets())[now] ?? '/docs';
}
