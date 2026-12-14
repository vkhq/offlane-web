import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { Shot } from './types';

const run = promisify(execFile);

// Search Menu Items over TextEdit, with “bold” typed and Bold found under
// Format › Font. Menu Search reads the menus with Accessibility, which the
// runner allows Offlane before it starts (see scripts/shots/access.mjs).
export default {
  id: 'menu-search',
  window: 'launcher',
  async steps({ type, waitFor, pause }) {
    // A short rich-text note, opened in TextEdit as from Finder: telling
    // TextEdit what to do would need the Automation permission as well.
    const note = path.join(tmpdir(), 'Harbour notes.rtf');
    await writeFile(note, '{\\rtf1\\ansi Ferry at ten past nine.}\n');
    await run('open', ['-a', 'TextEdit', note]);
    await pause(3000);
    // Menu Search reads the menus of the app in front as it runs, so its link
    // is opened without bringing Offlane to the front, leaving TextEdit there.
    await run('open', ['-g', 'offlane://run/command:search-menus']);
    await waitFor('Menu Item');
    // Typed once the list has settled, or the field is emptied as it shows.
    await pause(1500);
    await type('bold');
    // Bold is always in the list; its place under Format shows the search
    // has narrowed it.
    await waitFor('Format › Font');
    await pause(1000);
  },
} satisfies Shot;
