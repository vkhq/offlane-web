'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import type { Folder, Item, Node, Root } from 'fumadocs-core/page-tree';
import { Label } from '@/lib/docs/label';
import { ChevronIcon } from './icons';

// The list of every page, by group, as groups.ts arranges it: a group's
// name, then its pages. The Tools group's kinds (Video, PDF and the rest)
// fold away, so its fifty pages don't bury the groups below; the kind the
// reader is in is open. The same list is drawn beside the page on a wide
// screen and in the menu on a narrow one.

interface SidebarProps {
  readonly tree: Root;
  /** The addresses of the pages labelled New. */
  readonly fresh: readonly string[];
  /** Whether to bring the current page into view as the list is shown. */
  readonly reveal?: boolean;
}

interface Group {
  readonly id: string;
  readonly name: ReactNode;
  readonly nodes: Node[];
}

/** The tree's nodes, split at each group's heading. */
function groupsOf(tree: Root): Group[] {
  const groups: Group[] = [];
  for (const node of tree.children) {
    if (node.type === 'separator') {
      groups.push({ id: node.$id ?? String(groups.length), name: node.name, nodes: [] });
    } else if (groups.length === 0) {
      groups.push({ id: 'pages', name: null, nodes: [node] });
    } else {
      groups[groups.length - 1].nodes.push(node);
    }
  }
  return groups.filter(({ nodes }) => nodes.length > 0);
}

/** An address as the pages are listed: without a trailing slash. */
const trim = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path);

function contains(folder: Folder, path: string): boolean {
  if (folder.index && trim(folder.index.url) === path) return true;
  return folder.children.some((node) =>
    node.type === 'folder' ? contains(node, path) : node.type === 'page' && trim(node.url) === path,
  );
}

function pageCount(folder: Folder): number {
  return (
    (folder.index ? 1 : 0) +
    folder.children.reduce(
      (count, node) => count + (node.type === 'folder' ? pageCount(node) : node.type === 'page' ? 1 : 0),
      0,
    )
  );
}

function PageLink({ item, path, fresh }: { item: Item; path: string; fresh: ReadonlySet<string> }) {
  const current = trim(item.url) === path;
  return (
    <li>
      <Link
        href={item.url}
        aria-current={current ? 'page' : undefined}
        className="docs-nav-link"
      >
        <span className="min-w-0">{item.name}</span>
        {fresh.has(item.url) && <Label>New</Label>}
      </Link>
    </li>
  );
}

function Nodes({ nodes, path, fresh }: { nodes: readonly Node[]; path: string; fresh: ReadonlySet<string> }) {
  return nodes.map((node, at) => {
    if (node.type === 'page') return <PageLink key={node.url} item={node} path={path} fresh={fresh} />;
    if (node.type === 'separator') return null;
    return <FolderItem key={node.$id ?? at} folder={node} path={path} fresh={fresh} />;
  });
}

function FolderItem({ folder, path, fresh }: { folder: Folder; path: string; fresh: ReadonlySet<string> }) {
  const here = contains(folder, path);
  return (
    <li>
      {/* Opened by the reader, or because the current page is inside;
          moving to a page in another kind opens that one as well. */}
      <details className="group/kind" open={here || undefined}>
        <summary className="docs-nav-link cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <ChevronIcon className="size-3.5 shrink-0 text-ink-soft transition-transform group-open/kind:rotate-90 motion-reduce:transition-none" />
          <span className="min-w-0 flex-1">{folder.name}</span>
          <span className="text-xs tabular-nums text-ink-soft">{pageCount(folder)}</span>
        </summary>
        <ul className="mt-0.5 ml-[1.0625rem] border-l border-hairline pl-2">
          {folder.index && <PageLink item={folder.index} path={path} fresh={fresh} />}
          <Nodes nodes={folder.children} path={path} fresh={fresh} />
        </ul>
      </details>
    </li>
  );
}

export function Sidebar({ tree, fresh, reveal = false }: SidebarProps) {
  const path = trim(usePathname());
  const freshSet = new Set(fresh);
  const list = useRef<HTMLElement>(null);

  // A page far down a long group would otherwise open with its own link
  // out of sight; the list is scrolled, not the page.
  useEffect(() => {
    if (!reveal) return;
    const box = list.current?.closest<HTMLElement>('[data-sidebar-scroll]');
    const link = list.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!box || !link) return;
    const top = link.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (top < 0 || top > box.clientHeight - 48) box.scrollTop += top - box.clientHeight / 3;
  }, [reveal]);

  return (
    <nav ref={list} aria-label="Manual" className="flex flex-col gap-6 text-[0.875rem]">
      {groupsOf(tree).map((group) => (
        <div key={group.id}>
          {group.name !== null && (
            <p id={`nav-${group.id}`} className="mb-1.5 px-3 text-xs font-medium text-ink-soft">
              {group.name}
            </p>
          )}
          <ul aria-labelledby={group.name !== null ? `nav-${group.id}` : undefined} className="flex flex-col gap-px">
            <Nodes nodes={group.nodes} path={path} fresh={freshSet} />
          </ul>
        </div>
      ))}
    </nav>
  );
}
