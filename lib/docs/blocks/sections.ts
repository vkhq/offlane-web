import type { Node, Root } from 'fumadocs-core/page-tree';
import { GROUPS } from '../groups';

// The groups of the manual as the home page lists them, one card each. They
// are read from the sidebar's tree, so a group shows up as soon as it has a
// page (and goes when it has none, as a group of drafts does in production),
// and each card leads to the group's first page.

/** The line under each group's name on the home page. */
export const GROUP_DESCRIPTIONS: Readonly<Record<string, string>> = {
  start: 'Install Offlane and find your way round it.',
  launcher: 'Find and run a tool, an app, a file or a command from anywhere.',
  'your-mac': 'Commands for your Mac itself: sleep, sound, Wi-Fi, displays and more.',
  tweaks: 'Small changes to how the keyboard, mouse, windows and Finder behave.',
  screen: 'Screenshots and recordings, and the text on your screen.',
  voice: 'Text read aloud, and your microphones in a meeting.',
  work: 'Work sessions, timers and lists that keep you on task.',
  automate: 'Scripts and recipes that take several steps for you.',
  tools: 'Every tool for video, audio, images, PDFs, text and files.',
  settings: 'What each of Offlane’s settings does.',
  help: 'What to do when something doesn’t go as it should.',
};

export interface Section {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** The address of the group's first page. */
  readonly url: string;
  /** How many pages the group has. */
  readonly pages: number;
}

/** The addresses of the pages under `nodes`, in the sidebar's order. */
function pageUrls(nodes: readonly Node[]): string[] {
  return nodes.flatMap((node): string[] => {
    if (node.type === 'page') return [node.url];
    if (node.type === 'folder') {
      return [...(node.index ? [node.index.url] : []), ...pageUrls(node.children)];
    }
    return [];
  });
}

/**
 * The groups that have pages, in the sidebar's order. The tree is the one
 * groups.ts arranges: a separator with the id `group:<id>` before each
 * group's pages.
 */
export function sectionsOf(tree: Root): Section[] {
  const names = new Map(GROUPS.map((group) => [group.id, group.name]));
  const sections: Section[] = [];
  let current: { id: string; nodes: Node[] } | null = null;

  const close = () => {
    if (!current) return;
    const urls = pageUrls(current.nodes);
    if (urls.length > 0) {
      sections.push({
        id: current.id,
        name: names.get(current.id) ?? current.id,
        description: GROUP_DESCRIPTIONS[current.id] ?? '',
        url: urls[0],
        pages: urls.length,
      });
    }
  };

  for (const node of tree.children) {
    const id = node.type === 'separator' ? /^group:(.+)$/.exec(node.$id ?? '')?.[1] : undefined;
    if (id !== undefined) {
      close();
      current = { id, nodes: [] };
    } else if (current) {
      current.nodes.push(node);
    }
  }
  close();
  return sections;
}
