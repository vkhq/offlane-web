import { copyFile, mkdir, readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import type { Shot } from './types';

// A backup being restored: the launcher's form titled Backup of a date and
// time, with a ticked box for each part in it and how many of each, and If
// One Is Already Here at Keep What Is Here. It is taken last, once the other
// shots have saved snippets, a quicklink and clipboard history. The backup
// is made with Export Everything, as a person would; Import Backup would
// then ask for it in an Open dialog the runner can't use, so it is put
// where the app keeps its own backups and opened with Restore Backup, which
// shows the same form.
const DOWNLOADS = path.join(homedir(), 'Downloads');
/** A backup must have a password; this one is made up for the picture. */
const PASSWORD = 'harbour-tide-2026';
const BACKUPS = path.join(homedir(), 'Library/Application Support/Offlane/launcher/backups');

/** The newest backup Export Everything saved, in Downloads. */
async function newestExport() {
  const names = (await readdir(DOWNLOADS)).filter((name) => /^Offlane Backup .*\.offlanebackup$/.test(name));
  const dated = await Promise.all(
    names.map(async (name) => ({ name, at: (await stat(path.join(DOWNLOADS, name))).mtimeMs })),
  );
  return dated.sort((a, b) => b.at - a.at)[0]?.name;
}

export default {
  id: 'backups',
  window: 'launcher',
  last: true,
  async steps({ run, waitFor, fill, key, pause, page }) {
    await run('command:export-everything');
    await waitFor('Export Everything');
    await fill('[data-field="password"]', PASSWORD);
    await fill('[data-field="again"]', PASSWORD);
    await key('Meta+Enter');
    await pause(4000);
    const exported = await newestExport();
    if (!exported) throw new Error('Export Everything saved no backup in Downloads.');
    // The folder is made by the app's first automatic backup, which hasn't
    // come yet on a Mac set up afresh.
    await mkdir(BACKUPS, { recursive: true });
    await copyFile(path.join(DOWNLOADS, exported), path.join(BACKUPS, `backup-${Date.now()}.offlanebackup`));
    await pause(1000);
    await run('command:restore-backup');
    await waitFor('Restore Backup');
    // Open carries its keys in its name, so it is pressed by them.
    await key('Meta+Enter');
    await pause(1500);
    // With automatic backups off, the app has no password of its own for
    // it, and asks for the one it was made with.
    if (await page.evaluate(() => document.body.innerText.includes('Open Backup'))) {
      await fill('[data-field="password"]', PASSWORD);
      await key('Meta+Enter');
      await pause(1500);
    }
    await waitFor('If One Is Already Here');
    await pause(1000);
  },
} satisfies Shot;
