// @ts-check
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { FILES, compareVersions, featureHash, parseArgs, readJson, writeJson } from './files.mjs';

// npm run docs:sync -- [version] [--from <file>]
//
// Brings content/features.json up to a release of the app: the features the
// core it was built with knows of, from that core's release, and the ones
// kept by hand in content/features.app.json. With no version it takes the
// newest release of the app. --from reads the core's list from a file
// instead, such as a dist/features.json, or content/features.json itself to
// take in a change to features.app.json without going online.

const APP_REPO = 'vkhq/offlane-app';
const CORE_REPO = 'vkhq/offlane-core';

/** The first core release whose package has dist/features.json in it. */
export const FIRST_CORE_WITH_LIST = '1.44.0';

/** The path of the list inside the core's package. */
const LIST_IN_PACKAGE = 'package/dist/features.json';

/**
 * The core version an app's package.json pins, from its offlane-core
 * dependency: a release's .tgz address, a git address with a tag, or a plain
 * version. Null if it pins none it can tell.
 * @param {{ dependencies?: Record<string, string>, devDependencies?: Record<string, string> }} pkg
 */
export function corePin(pkg) {
  const spec = pkg.dependencies?.['offlane-core'] ?? pkg.devDependencies?.['offlane-core'];
  if (spec === undefined) return null;
  const version = /(\d+\.\d+\.\d+)/.exec(spec)?.[1];
  if (version === undefined) return null;
  const url = /^https:\/\/.+\.tgz$/.test(spec)
    ? spec
    : `https://github.com/${CORE_REPO}/releases/download/v${version}/offlane-core-${version}.tgz`;
  return { version, url };
}

/**
 * One file from a .tgz, or undefined if it isn't in it. Plain tar, read here
 * rather than with a package: 512-byte headers, each followed by its file.
 * @param {Buffer} tgz
 * @param {string} wanted
 */
export function fileFromTgz(tgz, wanted) {
  const tar = gunzipSync(tgz);
  /** @type {string | undefined} */
  let longName;
  let at = 0;
  while (at + 512 <= tar.length) {
    const header = tar.subarray(at, at + 512);
    if (header.every((byte) => byte === 0)) break;
    const field = (/** @type {number} */ start, /** @type {number} */ length) =>
      header.subarray(start, start + length).toString('utf8').replace(/\0.*$/s, '');
    const size = Number.parseInt(field(124, 12).trim() || '0', 8);
    const type = field(156, 1);
    const prefix = field(345, 155);
    const name = longName ?? (prefix ? `${prefix}/${field(0, 100)}` : field(0, 100));
    const body = tar.subarray(at + 512, at + 512 + size);
    longName = undefined;
    if (type === 'L') {
      // A GNU long name, for the entry that follows.
      longName = body.toString('utf8').replace(/\0.*$/s, '');
    } else if (type === 'x') {
      // A pax header; only the path it may give the next entry matters.
      longName = /\d+ path=([^\n]*)\n/.exec(body.toString('utf8'))?.[1];
    } else if ((type === '0' || type === '' ) && name === wanted) {
      return Buffer.from(body);
    }
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return undefined;
}

/**
 * @typedef {Record<string, unknown> & { id: string, kind: string, name: string, hash: string }} Feature
 * @typedef {{ v: 1, core: string, app: string, features: Feature[] }} FeaturesFile
 */

/** The features in a list, whichever shape it comes in: a plain list, or an
 *  object with them under `features`, as dist/features.json and
 *  content/features.json both have. */
export function featuresIn(/** @type {unknown} */ value, /** @type {string} */ where) {
  const list = Array.isArray(value) ? value : /** @type {{ features?: unknown }} */ (value ?? {}).features;
  if (!Array.isArray(list)) throw new Error(`${where} has no list of features`);
  for (const [index, feature] of list.entries()) {
    const ok =
      feature && typeof feature === 'object' &&
      ['id', 'kind', 'name'].every((key) => typeof feature[key] === 'string' && feature[key]);
    if (!ok) throw new Error(`${where}: feature ${index + 1} has no id, kind or name`);
  }
  return /** @type {Record<string, unknown>[]} */ (list);
}

/**
 * The features file for a release: the core's features, less any tool that
 * is off until a person turns it on (its manifest names what turns it on, in
 * `enabledBy`), then the ones kept by hand, each given its hash.
 * @param {Record<string, unknown>[]} core
 * @param {Record<string, unknown>[]} kept the features in content/features.app.json
 * @param {{ core: string, app: string }} versions
 * @returns {FeaturesFile}
 */
export function mergeFeatures(core, kept, versions) {
  const fromCore = core.filter((feature) => feature.enabledBy === undefined);
  const ids = new Set(fromCore.map((feature) => feature.id));
  for (const feature of kept) {
    if (ids.has(feature.id)) {
      throw new Error(
        `${FILES.appFeatures} lists ${feature.id}, which the core's list now has too: take it out of ${FILES.appFeatures}.`,
      );
    }
    if (feature.hash !== undefined) {
      throw new Error(`${FILES.appFeatures}: ${feature.id} has a hash; leave it out, as docs:sync works it out.`);
    }
  }
  const all = [...fromCore, ...kept.map((feature) => ({ ...feature, hash: featureHash(feature) }))];
  const seen = new Set();
  for (const feature of all) {
    if (seen.has(feature.id)) throw new Error(`${feature.id} is listed twice`);
    seen.add(feature.id);
    if (typeof feature.hash !== 'string' || !feature.hash) throw new Error(`${feature.id} has no hash`);
  }
  return { v: 1, core: versions.core, app: versions.app, features: /** @type {Feature[]} */ (all) };
}

/**
 * The core's features from a file given with --from. A content/features.json
 * made before has the hand-kept features in it already; they are taken out,
 * to be put back as content/features.app.json has them now. Those are the
 * topics, which only that file adds, and anything else it lists.
 * @param {unknown} value
 * @param {string} where
 * @param {Record<string, unknown>[]} kept
 */
export function coreFromFile(value, where, kept) {
  const features = featuresIn(value, where);
  const made = value !== null && typeof value === 'object' && 'app' in value;
  if (!made) return features;
  const keptIds = new Set(kept.map((feature) => feature.id));
  return features.filter((feature) => feature.kind !== 'topic' && !keptIds.has(feature.id));
}

/** Fetches a URL, saying which one when it fails. */
async function get(/** @type {string} */ url, /** @type {Record<string, string>} */ headers = {}) {
  const response = await fetch(url, { headers, redirect: 'follow' });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response;
}

/** The newest release of the app: GitHub's latest release, or, where its API
 *  can't be reached, the highest version tag. */
async function newestApp() {
  const headers = process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};
  try {
    const release = /** @type {{ tag_name: string }} */ (
      await (await get(`https://api.github.com/repos/${APP_REPO}/releases/latest`, headers)).json()
    );
    return release.tag_name.replace(/^v/, '');
  } catch (error) {
    const tags = execFileSync('git', ['ls-remote', '--tags', `https://github.com/${APP_REPO}.git`], { encoding: 'utf8' })
      .split('\n')
      .map((line) => /refs\/tags\/v(\d+\.\d+\.\d+)$/.exec(line)?.[1])
      .filter((tag) => tag !== undefined)
      .sort(compareVersions);
    if (tags.length === 0) throw error;
    return /** @type {string} */ (tags.at(-1));
  }
}

/** Runs the script; gives the exit code. */
export async function main(/** @type {string[]} */ argv, /** @type {string} */ root = process.cwd()) {
  const { flags, rest } = parseArgs(argv, ['from']);
  const kept = featuresIn(readJson(root, FILES.appFeatures), FILES.appFeatures);
  const current = /** @type {Partial<FeaturesFile>} */ (readJson(root, FILES.features, {}));

  if (typeof flags.from === 'string') {
    const raw = JSON.parse(readFileSync(resolve(root, flags.from), 'utf8'));
    const given = /** @type {{ core?: unknown, app?: unknown }} */ (Array.isArray(raw) ? {} : raw);
    const app = rest[0] ?? (typeof given.app === 'string' ? given.app : current.app ?? '');
    const core = typeof given.core === 'string' ? given.core : current.core ?? '';
    const file = mergeFeatures(coreFromFile(raw, flags.from, kept), kept, { core, app });
    writeJson(root, FILES.features, file);
    console.log(`Wrote ${FILES.features}: ${file.features.length} features, app ${app || '(unknown)'}, core ${core || '(unknown)'}.`);
    return 0;
  }

  const app = (rest[0] ?? (await newestApp())).replace(/^v/, '');
  const pkg = await (await get(`https://raw.githubusercontent.com/${APP_REPO}/v${app}/package.json`)).json();
  const pin = corePin(pkg);
  if (pin === null) {
    console.error(`Offlane ${app}'s package.json pins no version of offlane-core that this can read.`);
    return 1;
  }
  const leftAlone = `${FILES.features} is left as it is.`;
  if (compareVersions(pin.version, FIRST_CORE_WITH_LIST) < 0) {
    console.error(
      `Offlane ${app} is built with offlane-core ${pin.version}, which has no dist/features.json: the core ` +
        `includes it from ${FIRST_CORE_WITH_LIST} on. ${leftAlone} To make it from a list you have, use --from <file>.`,
    );
    return 1;
  }
  const tgz = Buffer.from(await (await get(pin.url)).arrayBuffer());
  const list = fileFromTgz(tgz, LIST_IN_PACKAGE);
  if (list === undefined) {
    console.error(`offlane-core ${pin.version}'s package has no ${LIST_IN_PACKAGE.slice('package/'.length)}. ${leftAlone}`);
    return 1;
  }
  const file = mergeFeatures(featuresIn(JSON.parse(list.toString('utf8')), 'dist/features.json'), kept, {
    core: pin.version,
    app,
  });
  writeJson(root, FILES.features, file);
  console.log(`Wrote ${FILES.features}: ${file.features.length} features, app ${app}, core ${pin.version}.`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    },
  );
}
