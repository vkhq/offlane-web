import type { Folder, Node, Root } from 'fumadocs-core/page-tree';

// The sidebar's groups. Each is a folder in content/docs whose name is in
// brackets, such as content/docs/(launcher), so that it gives the sidebar a
// heading without adding to the page's address. Their order and names are
// fixed here, in code, rather than in a meta.json at the top of content/docs:
// that way adding a page never means editing a file that pages in other
// groups share. Within a group, pages are in alphabetical order of title,
// unless the group's own meta.json lists them.

export interface Group {
  readonly id: string;
  readonly name: string;
}

export const GROUPS: readonly Group[] = [
  { id: 'start', name: 'Start Here' },
  { id: 'launcher', name: 'Launcher' },
  { id: 'your-mac', name: 'Your Mac' },
  { id: 'tweaks', name: 'Tweaks' },
  { id: 'screen', name: 'Screen' },
  { id: 'voice', name: 'Voice and Meetings' },
  { id: 'work', name: 'Work' },
  { id: 'automate', name: 'Automate' },
  { id: 'tools', name: 'Tools' },
  { id: 'settings', name: 'Settings' },
  { id: 'help', name: 'Help' },
];

/** The Tools group is split by the kind of file a tool works on, each kind a
 *  folder of its own inside it, such as content/docs/(tools)/(video). */
export const TOOL_KINDS: readonly Group[] = [
  { id: 'video', name: 'Video' },
  { id: 'audio', name: 'Audio' },
  { id: 'images', name: 'Images' },
  { id: 'pdf', name: 'PDF' },
  { id: 'documents', name: 'Documents' },
  { id: 'text', name: 'Text' },
  { id: 'files', name: 'Files' },
];

/** The id of the group a folder is for: its own name, without the brackets
 *  ("(your-mac)" is your-mac). Null for a folder whose name has none. */
export function groupOf(folder: Pick<Folder, '$ref'>): string | null {
  const path = folder.$ref?.folder ?? '';
  const name = path.split('/').filter(Boolean).at(-1) ?? '';
  const match = /^\((.+)\)$/.exec(name);
  return match ? match[1] : null;
}

/** A folder's pages, its index page first, as they are to be listed. */
function contents(folder: Folder): Node[] {
  return folder.index ? [folder.index, ...folder.children] : [...folder.children];
}

/** The folders among `nodes` that are for one of `groups`, by group id. */
function byGroup(nodes: readonly Node[], groups: readonly Group[]): Map<string, Folder> {
  const known = new Set(groups.map(({ id }) => id));
  const found = new Map<string, Folder>();
  for (const node of nodes) {
    if (node.type !== 'folder') continue;
    const id = groupOf(node);
    if (id !== null && known.has(id)) found.set(id, node);
  }
  return found;
}

/** Whether `node` is one of the folders that `byGroup` took. */
function isTaken(node: Node, taken: Map<string, Folder>): boolean {
  return node.type === 'folder' && [...taken.values()].includes(node);
}

/**
 * The Tools group's contents: a folder for each kind of file, in the order
 * and with the names above, leaving out a kind with no pages. Anything else
 * in the group follows them.
 */
function toolsContents(folder: Folder): Node[] {
  const nodes = contents(folder);
  const kinds = byGroup(nodes, TOOL_KINDS);
  const folders = TOOL_KINDS.flatMap((kind): Node[] => {
    const found = kinds.get(kind.id);
    if (!found || contents(found).length === 0) return [];
    return [{ ...found, name: kind.name }];
  });
  return [...folders, ...nodes.filter((node) => !isTaken(node, kinds))];
}

/**
 * The sidebar as it is shown: each group a heading followed by its pages, in
 * the order of GROUPS, and a group with no pages left out altogether. A page
 * or folder outside every group (which the content tests forbid) is kept at
 * the end rather than lost.
 */
export function arrangeTree(root: Root): Root {
  const groups = byGroup(root.children, GROUPS);
  const arranged = GROUPS.flatMap((group): Node[] => {
    const folder = groups.get(group.id);
    if (!folder) return [];
    const nodes = group.id === 'tools' ? toolsContents(folder) : contents(folder);
    if (nodes.length === 0) return [];
    return [{ type: 'separator', $id: `group:${group.id}`, name: group.name }, ...nodes];
  });
  const rest = root.children.filter((node) => !isTaken(node, groups));
  return { ...root, children: [...arranged, ...rest] };
}
