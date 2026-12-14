import { chmod, mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import type { Shot } from './types';

// A script of one's own found in the launcher by its name, marked Script,
// with what it printed last on its second line. Scripts are turned on with
// Open Folder in Settings › Launcher, which makes the folder in Offlane's
// own; the script is written there, then run once from the launcher and
// trusted, as the app asks the first time.
const FOLDER = path.join(homedir(), 'Library/Application Support/Offlane/Scripts');
const SCRIPT = `#!/bin/sh
# @offlane.title Tide
# @offlane.mode inline
echo "High water 14:32"
`;

export default {
  id: 'scripts',
  window: 'launcher',
  async steps({ main, openSettings, openLauncher, type, key, waitFor, pause }) {
    // Settings is in the main window, not the launcher this shot is of.
    await openSettings('launcher');
    await main.getByText('Script Commands', { exact: true }).first().waitFor({ timeout: 30_000 });
    await main.getByRole('button', { name: 'Open Folder', exact: true }).first().click({ timeout: 20_000 });
    await pause(2000);
    await mkdir(FOLDER, { recursive: true, mode: 0o700 });
    const file = path.join(FOLDER, 'tide.sh');
    await writeFile(file, SCRIPT, { mode: 0o700 });
    await chmod(file, 0o700);
    await pause(2000);
    // The first run asks to trust it; the second press trusts and runs it.
    await openLauncher();
    await type('Tide');
    await waitFor('Script');
    await key('Enter');
    await pause(1200);
    await key('Enter');
    await pause(3000);
    await openLauncher();
    await type('Tide');
    await waitFor('High water 14:32');
    await pause(1000);
  },
} satisfies Shot;
