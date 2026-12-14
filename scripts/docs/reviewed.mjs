// @ts-check
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readPages } from '../../lib/docs/read.mjs';
import { FILES, parseArgs, readJson, writeJson } from './files.mjs';

// npm run docs:reviewed -- <id>… | --page <name>
//
// Says that a feature's page has been followed in the app as it is now: it
// writes each feature's current hash to content/reviewed.json, which
// docs:check compares with. --page does it for every feature a page covers.

/**
 * content/reviewed.json with the current hashes of `ids` in it, its keys in
 * order. Throws, naming it, for an id that is no feature.
 * @param {Readonly<Record<string, string>>} reviewed
 * @param {readonly { id: string, hash: string }[]} features
 * @param {readonly string[]} ids
 */
export function markReviewed(reviewed, features, ids) {
  const byId = new Map(features.map((feature) => [feature.id, feature.hash]));
  const next = { ...reviewed };
  for (const id of ids) {
    const hash = byId.get(id);
    if (hash === undefined) throw new Error(`${id} is no feature in ${FILES.features}.`);
    next[id] = hash;
  }
  return Object.fromEntries(Object.entries(next).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** Runs the script; gives the exit code. */
export function main(/** @type {string[]} */ argv, /** @type {string} */ root = process.cwd()) {
  const { flags, rest } = parseArgs(argv, ['page']);
  let ids = rest;
  if (typeof flags.page === 'string') {
    const name = flags.page.replace(/^\/?docs\/?/, '') || 'index';
    const page = readPages(join(root, FILES.content)).find((each) => each.name === name);
    if (!page) {
      console.error(`There is no page named ${name}.`);
      return 1;
    }
    ids = [...ids, ...page.covers];
  }
  if (ids.length === 0) {
    console.error('Name the features, as in npm run docs:reviewed -- tool:compress-video, or a page with --page <name>.');
    return 1;
  }
  const features = /** @type {{ features: { id: string, hash: string }[] }} */ (readJson(root, FILES.features)).features;
  const reviewed = markReviewed(readJson(root, FILES.reviewed, {}), features, ids);
  writeJson(root, FILES.reviewed, reviewed);
  console.log(`Marked as reviewed: ${ids.join(', ')}.`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    process.exit(main(process.argv.slice(2)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
