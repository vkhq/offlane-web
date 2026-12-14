// Adds a picture taken by hand, for a shot the runner can't take: it is
// written as public/shots/<id>.<hash>.webp, as the runner writes its own,
// and listed in content/shots.json. The picture should be a PNG from a
// Retina screen, two pixels to the point, such as a window taken with
// ⌘⇧4 then Space with its shadow left out (hold ⌥ as you click). Pass
// --frame main or --frame launcher for a picture of the page alone, taken
// some other way, to have the runner's window frame drawn round it.
//
//   node scripts/shots/add.ts <id> <picture.png> [--frame main|launcher] [--app 1.11.0]
//
// See shots/by-hand.md for the shots taken this way.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { frame, sizeInPoints, toWebp } from './picture.ts';
import { Store } from './store.ts';

const ROOT = join(import.meta.dirname, '../..');

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    frame: { type: 'string', default: '' },
    app: { type: 'string', default: '' },
  },
});

const [id, file] = positionals;
if (!id || !file) throw new Error('say the shot id and the picture: node scripts/shots/add.ts <id> <picture.png>');
if (!/^(?:tool:)?[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error(`${id} isn't a shot id`);
if (values.frame && values.frame !== 'main' && values.frame !== 'launcher') throw new Error('--frame is main or launcher');

const app = values.app || (JSON.parse(readFileSync(join(ROOT, 'content/features.json'), 'utf8')) as { app: string }).app;
const png = readFileSync(file);
const framed = values.frame ? await frame(png, values.frame as 'main' | 'launcher') : png;
const webp = await toWebp(framed);
const store = new Store(ROOT);
const entry = store.put(id, webp, await sizeInPoints(framed), app);
store.save();
console.log(`${id}: public/shots/${entry.file}, ${entry.width} × ${entry.height} points, ${Math.round(webp.length / 1024)} KB`);
