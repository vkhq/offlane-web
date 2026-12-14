#!/usr/bin/env node
// Adds a screenshot taken by hand (see shots/by-hand.md), as the runner adds
// those it takes: a WebP named for its id and its bytes in public/shots, the
// picture it replaces removed, and its size in points in content/shots.json.
//
//   node scripts/shots/add.mjs <id> <picture.png>
//
// The picture must be at twice its size in points, as a Retina Mac takes it.

import { readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { SCALE, fileName, toWebp } from './picture.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PICTURES = path.join(ROOT, 'public/shots');
const LIST = path.join(ROOT, 'content/shots.json');

const [id, source] = process.argv.slice(2);
if (!id || !source) {
  console.error('Usage: node scripts/shots/add.mjs <id> <picture.png>');
  process.exit(1);
}

const png = await sharp(await readFile(source)).png().toBuffer();
const { width = 0, height = 0 } = await sharp(png).metadata();
const bytes = await toWebp(png);
const file = fileName(id, bytes);
const app = JSON.parse(await readFile(path.join(ROOT, 'content/features.json'), 'utf8')).app;
/** @type {Record<string, { file: string, width: number, height: number, app: string }>} */
const list = existsSync(LIST) ? JSON.parse(await readFile(LIST, 'utf8')) : {};
const before = Object.hasOwn(list, id) ? list[id].file : undefined;
await writeFile(path.join(PICTURES, file), bytes);
if (before && before !== file) await rm(path.join(PICTURES, before), { force: true });
list[id] = { file, width: Math.round(width / SCALE), height: Math.round(height / SCALE), app: String(app) };
const sorted = Object.fromEntries(Object.entries(list).sort(([a], [b]) => a.localeCompare(b)));
await writeFile(LIST, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`${id}: public/shots/${file}, ${Math.round(bytes.length / 1024)} KB`);
