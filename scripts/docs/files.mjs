// @ts-check
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// What the docs' scripts share: where the files are, how they are read and
// written, and how a hand-kept feature's hash is made.

/** The files the scripts read and write, from the project's root. */
export const FILES = {
  content: 'content/docs',
  features: 'content/features.json',
  appFeatures: 'content/features.app.json',
  notDocumented: 'content/not-documented.json',
  pageComing: 'content/page-coming.json',
  reviewed: 'content/reviewed.json',
  moved: 'content/moved.json',
  shots: 'content/shots.json',
  shotFiles: 'public/shots',
  /** The home page's pictures, which it names by their ids in content/shots.json. */
  siteShots: 'app/home.ts',
};

/** Reads a JSON file, or gives `fallback` if there is none. */
export function readJson(/** @type {string} */ root, /** @type {string} */ path, /** @type {unknown} */ fallback = undefined) {
  const file = join(root, path);
  if (!existsSync(file) && fallback !== undefined) return fallback;
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${path} can't be read: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** Writes a JSON file as the repository keeps them: two spaces, and a line
 *  ending at the end. */
export function writeJson(/** @type {string} */ root, /** @type {string} */ path, /** @type {unknown} */ value) {
  writeFileSync(join(root, path), `${JSON.stringify(value, null, 2)}\n`);
}

/** A value as JSON with its keys in order, so that the same value always
 *  gives the same text. */
function canonical(/** @type {unknown} */ value) {
  return JSON.stringify(value, (_key, inner) =>
    inner && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : inner,
  );
}

/**
 * The hash of a feature kept by hand in content/features.app.json: the first
 * twelve hex digits of the SHA-256 of all it says, as the core's hashes are
 * twelve. It changes whenever anything about the feature does, which is what
 * tells docs:check that its page needs reading again.
 * @param {Record<string, unknown>} feature
 */
export function featureHash(feature) {
  const { hash: _hash, ...rest } = feature;
  void _hash;
  return createHash('sha256').update(canonical(rest)).digest('hex').slice(0, 12);
}

/** Compares two versions such as 1.41.0: negative, zero or positive. */
export function compareVersions(/** @type {string} */ a, /** @type {string} */ b) {
  const parts = (/** @type {string} */ v) => v.replace(/^v/, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** Arguments split into flags (--name value, or --name alone) and the rest. */
export function parseArgs(/** @type {string[]} */ argv, /** @type {string[]} */ withValue = []) {
  /** @type {Record<string, string | true>} */
  const flags = {};
  /** @type {string[]} */
  const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      rest.push(arg);
      continue;
    }
    const name = arg.slice(2);
    if (withValue.includes(name)) {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) throw new Error(`--${name} needs a value after it`);
      flags[name] = value;
      i += 1;
    } else {
      flags[name] = true;
    }
  }
  return { flags, rest };
}
