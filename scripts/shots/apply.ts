// Puts what a run of the shots changed onto the branch as it is now, for
// the workflow's commit job: the new pictures into public/shots, the ones
// they replace taken out, and content/shots.json updated id by id. It
// works from the run's list of changes rather than copying whole files,
// so that a commit made on the branch while the pictures were being taken
// is kept.
//
//   node scripts/shots/apply.ts <report folder>

import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { format, type Changes, type Entries } from './store.ts';

const ROOT = join(import.meta.dirname, '../..');
const report = process.argv[2];
if (!report) throw new Error('say which report folder to apply');

const changes = JSON.parse(readFileSync(join(report, 'changes.json'), 'utf8')) as Changes;
const listFile = join(ROOT, 'content/shots.json');
const entries = (existsSync(listFile) ? JSON.parse(readFileSync(listFile, 'utf8')) : {}) as Entries;

// Only plain file names, so that nothing can be written outside public/shots.
const safe = (file: string) => {
  if (basename(file) !== file || !/^[\w.:-]+\.webp$/.test(file)) throw new Error(`${file} isn't a picture's name`);
  return file;
};

// The folder isn't there on a branch that has no pictures yet.
mkdirSync(join(ROOT, 'public/shots'), { recursive: true });
for (const file of changes.remove) rmSync(join(ROOT, 'public/shots', safe(file)), { force: true });
for (const id of changes.drop) delete entries[id];
for (const [id, entry] of Object.entries(changes.set)) {
  const old = entries[id];
  if (old && old.file !== entry.file) rmSync(join(ROOT, 'public/shots', safe(old.file)), { force: true });
  copyFileSync(join(report, 'files', safe(entry.file)), join(ROOT, 'public/shots', entry.file));
  entries[id] = entry;
}
writeFileSync(listFile, format(entries));
console.log(`${Object.keys(changes.set).length} picture(s) added or changed, ${changes.drop.length} taken out`);
