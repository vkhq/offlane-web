// Which shots a push should take again, from the files it changed (given
// one per line on standard input). A changed shot file means its own
// shots; anything else (the runner, the samples, a shared recipe) means
// all of them, which is printed as nothing. Prints the ids joined by
// commas, as run.ts --ids takes them, or - when there is nothing to take.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Shot } from './types.ts';

const ROOT = join(import.meta.dirname, '../..');
// Notes such as README.md change no picture.
const changed = readFileSync(0, 'utf8')
  .split('\n')
  .filter((file) => file && !file.endsWith('.md'));

// A shot file of its own; tools.ts holds every tool's shots, so a change
// to it is treated as a change to all.
const ownShotFile = /^shots\/(?!tools\.ts$)[^/]+\.ts$/;

const ids: string[] = [];
let all = false;
for (const file of changed) {
  if (!ownShotFile.test(file)) {
    all = true;
    break;
  }
  try {
    const loaded = (await import(pathToFileURL(join(ROOT, file)).href)) as { default: Shot | Shot[] };
    ids.push(...([] as Shot[]).concat(loaded.default).map((shot) => shot.id));
  } catch {
    // A shot file that was deleted has nothing left to take.
  }
}
console.log(all ? '' : ids.join(',') || '-');
