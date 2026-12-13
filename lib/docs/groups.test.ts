import type { Folder, Item, Node, Root } from 'fumadocs-core/page-tree';
import { describe, expect, it } from 'vitest';
import { arrangeTree, GROUPS, groupOf } from './groups';

const page = (url: string): Item => ({ type: 'page', name: url, url });

const folder = (path: string, children: Node[], index?: Item): Folder => ({
  type: 'folder',
  name: path,
  $ref: { folder: path },
  children,
  index,
});

/** The tree as lines: a heading as "# name", a folder as "name/" with its
 *  pages indented under it, a page as its address. */
function outline(nodes: readonly Node[], indent = ''): string[] {
  return nodes.flatMap((node) => {
    if (node.type === 'separator') return [`${indent}# ${String(node.name)}`];
    if (node.type === 'page') return [`${indent}${node.url}`];
    return [`${indent}${String(node.name)}/`, ...outline(node.children, `${indent}  `)];
  });
}

describe('the sidebar', () => {
  it('has the groups in their fixed order and with their names', () => {
    expect(GROUPS.map(({ id }) => id)).toEqual([
      'start',
      'launcher',
      'your-mac',
      'tweaks',
      'screen',
      'voice',
      'work',
      'automate',
      'tools',
      'settings',
      'help',
    ]);
    expect(GROUPS.map(({ name }) => name)).toEqual([
      'Start Here',
      'Launcher',
      'Your Mac',
      'Tweaks',
      'Screen',
      'Voice and Meetings',
      'Work',
      'Automate',
      'Tools',
      'Settings',
      'Help',
    ]);
  });

  it('knows a group by its folder', () => {
    expect(groupOf({ $ref: { folder: '(your-mac)' } })).toBe('your-mac');
    expect(groupOf({ $ref: { folder: '(tools)/(video)' } })).toBe('video');
    expect(groupOf({ $ref: { folder: 'plain' } })).toBeNull();
    expect(groupOf({})).toBeNull();
  });

  it('puts the groups in order under headings, whatever order they came in', () => {
    const root: Root = {
      name: 'Docs',
      children: [
        folder('(help)', [page('/docs/support')]),
        folder('(launcher)', [page('/docs/clipboard-history')]),
        folder('(start)', [page('/docs/install')], page('/docs')),
      ],
    };
    expect(outline(arrangeTree(root).children)).toEqual([
      '# Start Here',
      '/docs',
      '/docs/install',
      '# Launcher',
      '/docs/clipboard-history',
      '# Help',
      '/docs/support',
    ]);
  });

  it('leaves out a group with no pages', () => {
    const root: Root = {
      name: 'Docs',
      children: [folder('(start)', [page('/docs')]), folder('(work)', [])],
    };
    expect(outline(arrangeTree(root).children)).toEqual(['# Start Here', '/docs']);
  });

  it('splits Tools by kind, in order, leaving out an empty kind', () => {
    const root: Root = {
      name: 'Docs',
      children: [
        folder('(tools)', [
          folder('(tools)/(pdf)', [page('/docs/merge-pdfs')]),
          folder('(tools)/(audio)', []),
          folder('(tools)/(video)', [page('/docs/compress-video'), page('/docs/trim-video')]),
        ]),
      ],
    };
    expect(outline(arrangeTree(root).children)).toEqual([
      '# Tools',
      'Video/',
      '  /docs/compress-video',
      '  /docs/trim-video',
      'PDF/',
      '  /docs/merge-pdfs',
    ]);
  });

  it('keeps anything outside every group at the end', () => {
    const root: Root = {
      name: 'Docs',
      children: [page('/docs/stray'), folder('(start)', [page('/docs')])],
    };
    expect(outline(arrangeTree(root).children)).toEqual(['# Start Here', '/docs', '/docs/stray']);
  });
});
