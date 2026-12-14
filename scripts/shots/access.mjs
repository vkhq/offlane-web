// Allows Offlane to use Accessibility on the Mac that takes the pictures, so
// that Menu Search can read the menus of the app in front. A person allows
// it in System Settings; GitHub's Macs let the runner write the same
// permission into macOS's own list of them, which they leave writable.

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** Offlane's bundle id (shared/brand.ts in the core). */
const BUNDLE = 'app.offlane.desktop';

/** Writes the permission, before the app starts. */
export async function allowAccessibility() {
  const database = '/Library/Application Support/com.apple.TCC/TCC.db';
  await run('sudo', [
    'sqlite3',
    database,
    'INSERT OR REPLACE INTO access (service, client, client_type, auth_value, auth_reason, auth_version, indirect_object_identifier, flags, last_modified) ' +
      `VALUES ('kTCCServiceAccessibility', '${BUNDLE}', 0, 2, 4, 1, 'UNUSED', 0, CAST(strftime('%s','now') AS INTEGER));`,
  ]);
}
