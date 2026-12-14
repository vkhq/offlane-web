// Readies Settings › Privacy for its picture, which shows sharing turned on
// and a few events under Recent Events. A run must never send usage data
// from GitHub's Mac, so the address the app sends it to is blocked first;
// the events listed are then written where the app keeps those it has sent,
// as examples made from its own catalogue of what may be sent. Nothing is
// sent, and the picture is of the page as it looks once something has been.

import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** Where the core keeps what sharing usage data needs (src/usage/ in the core). */
const USAGE = path.join(homedir(), 'Library/Application Support/Offlane/usage');

/** The host the core sends usage data to (src/usage/send.ts in the core). */
const HOST = 'www.google-analytics.com';

/**
 * Blocks the usage data host for the whole Mac, then turns sharing on and
 * lists a few events as sent. Run before the app starts, which reads them
 * as it starts.
 * @param {number} now the time the run began, in milliseconds
 */
export async function readyPrivacy(now) {
  const hosts = await readFile('/etc/hosts', 'utf8');
  if (!hosts.includes(HOST)) {
    // GitHub's Macs let the runner use sudo without a password.
    await run('sudo', ['sh', '-c', `printf '\\n0.0.0.0 ${HOST}\\n:: ${HOST}\\n' >> /etc/hosts`]);
    await run('sudo', ['dscacheutil', '-flushcache']).catch(() => {});
    await run('sudo', ['killall', '-HUP', 'mDNSResponder']).catch(() => {});
  }
  // Checked as well as written: if the host still answers, nothing goes on.
  const { stdout } = await run('dscacheutil', ['-q', 'host', '-a', 'name', HOST]).catch(() => ({ stdout: '' }));
  if (/ip_address: (?!0\.0\.0\.0)\d/.test(stdout)) throw new Error(`${HOST} is still reachable, so sharing stays off.`);

  await mkdir(USAGE, { recursive: true });
  await writeFile(path.join(USAGE, 'consent.json'), JSON.stringify({ on: true, asked: true }));
  await writeFile(path.join(USAGE, 'install.json'), JSON.stringify({ id: randomUUID() }));
  const minutes = (/** @type {number} */ n) => now - n * 60_000;
  const events = [
    { name: 'usage_on', params: {}, face: 'core', at: minutes(14) },
    { name: 'launcher_shown', params: { via: 'hotkey' }, face: 'core', at: minutes(11) },
    {
      name: 'tool_run',
      params: { tool_id: 'compress-images', source: 'window', outcome: 'done', duration: '1-5s' },
      face: 'core',
      at: minutes(9),
    },
    { name: 'launcher_view_opened', params: { view: 'clipboard-history' }, face: 'core', at: minutes(6) },
    {
      name: 'tool_run',
      params: { tool_id: 'merge-pdfs', source: 'launcher', outcome: 'done', duration: '<1s' },
      face: 'core',
      at: minutes(3),
    },
  ];
  await writeFile(path.join(USAGE, 'recent.jsonl'), `${events.map((event) => JSON.stringify(event)).join('\n')}\n`);
}
