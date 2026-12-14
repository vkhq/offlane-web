import type { LoaderPlugin } from 'fumadocs-core/source';
import { isDraft } from './drafts';
import { arrangeTree } from './groups';
import { Label } from './label';

// How the sidebar is made from the pages: the groups in order under their
// headings (see groups.ts), and a Draft label beside each draft's name, where
// drafts are shown at all.

export function sidebarPlugin(): LoaderPlugin {
  return {
    name: 'offlane:sidebar',
    transformPageTree: {
      file(node, filePath) {
        const file = filePath === undefined ? undefined : this.storage.read(filePath);
        if (file?.format !== 'page' || !isDraft(file.data as { draft?: boolean })) return node;
        return {
          ...node,
          name: (
            <>
              {node.name} <Label>Draft</Label>
            </>
          ),
        };
      },
      root: arrangeTree,
    },
  };
}
