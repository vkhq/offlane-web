// @ts-check
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { followMoves } from '../../lib/docs/moves.mjs';
import { readPages } from '../../lib/docs/read.mjs';
import { FILES, parseArgs, readJson } from './files.mjs';

// npm run docs:check [-- --strict | --report]
//
// Holds the docs to the features of the release they describe, and to
// themselves: every feature on a page (or said not to need one), no feature
// on two, nothing covered that the app doesn't have, every covered feature
// read again since it last changed, every picture there and used, and every
// link leading somewhere. Each problem names the file to change and how.
//
// A feature whose page is still to be written is listed in
// content/page-coming.json, and is only noted. Any other feature with no
// page, and a picture not yet taken, are warnings while someone is writing,
// and errors with --strict, which the checks on GitHub use. A picture no
// page shows yet is always a warning; everything else is always an error.
// --report prints how many of each there are, and exits 0.

/**
 * @typedef {import('../../lib/docs/read.mjs').DocPage} DocPage
 * @typedef {{ id: string, kind: string, name: string, hash: string }} Feature
 * @typedef {'error' | 'warning' | 'note'} Level
 * @typedef {{ level: Level, kind: string, file: string, message: string }} Finding
 * @typedef {object} Inputs
 * @property {readonly DocPage[]} pages
 * @property {readonly Feature[]} features
 * @property {readonly Record<string, unknown>[]} appFeatures the features in content/features.app.json
 * @property {Readonly<Record<string, string>>} notDocumented
 * @property {readonly string[]} pageComing features whose pages are still to be written
 * @property {Readonly<Record<string, string>>} reviewed
 * @property {{ features?: Readonly<Record<string, string>>, pages?: Readonly<Record<string, string>> }} moved
 * @property {Readonly<Record<string, { file: string }>>} shots
 * @property {readonly string[]} shotFiles the files in public/shots
 * @property {readonly string[]} [siteShots] the pictures the site's own pages
 *   show outside the docs, such as the home page's, by id
 */

/** The kinds of problem that are only warnings without --strict. */
const UNFINISHED = new Set(['missing-page', 'missing-shot']);

/** Where a page is, as the problems name it. */
const fileOf = (/** @type {DocPage} */ page) => `${FILES.content}/${page.path}`;

/**
 * Every problem with the docs, in the order they were found.
 * @param {Inputs} inputs
 * @param {{ strict?: boolean }} options
 * @returns {Finding[]}
 */
export function check(inputs, { strict = false } = {}) {
  /** @type {Finding[]} */
  const findings = [];
  /** @type {(kind: string, file: string, message: string, level?: Level) => void} */
  const add = (kind, file, message, level) =>
    findings.push({ kind, file, message, level: level ?? (UNFINISHED.has(kind) && !strict ? 'warning' : 'error') });

  const byId = new Map(inputs.features.map((feature) => [feature.id, feature]));
  const coming = new Set(inputs.pageComing);
  const label = (/** @type {string} */ id) => {
    const feature = byId.get(id);
    return feature ? `${id} (${feature.name})` : id;
  };

  // Which pages cover each feature.
  /** @type {Map<string, DocPage[]>} */
  const coveredBy = new Map();
  for (const page of inputs.pages) {
    for (const id of page.covers) coveredBy.set(id, [...(coveredBy.get(id) ?? []), page]);
  }

  for (const feature of inputs.features) {
    const pages = coveredBy.get(feature.id) ?? [];
    const reason = Object.hasOwn(inputs.notDocumented, feature.id);
    if (pages.length === 0 && !reason && coming.has(feature.id)) {
      add('page-coming', FILES.pageComing, `${label(feature.id)} has its page still to come.`, 'note');
    } else if (pages.length === 0 && !reason) {
      add(
        'missing-page',
        FILES.features,
        `${label(feature.id)} is on no page. Fix: add it to the covers of the page about it, or to ` +
          `${FILES.notDocumented} with the reason it has none.`,
      );
    }
    if (pages.length > 1) {
      add(
        'covered-twice',
        fileOf(pages[1]),
        `${label(feature.id)} is covered by ${pages.map(fileOf).join(' and ')}. Fix: keep it in the covers ` +
          'of one; the other can link to it.',
      );
    }
    if (pages.length > 0 && pages.every((page) => page.draft)) {
      add(
        'draft-only',
        fileOf(pages[0]),
        `${label(feature.id)} is covered by a draft only, which production leaves out until it is published.`,
        'note',
      );
    }
    if (pages.length > 0 && reason) {
      add(
        'documented-after-all',
        FILES.notDocumented,
        `${label(feature.id)} is listed as not documented, but ${fileOf(pages[0])} covers it. Fix: take it ` +
          `out of ${FILES.notDocumented}.`,
      );
    }
    if (coming.has(feature.id) && (pages.length > 0 || reason)) {
      add(
        'documented-after-all',
        FILES.pageComing,
        `${label(feature.id)} is listed as having its page still to come, but ` +
          `${pages.length > 0 ? `${fileOf(pages[0])} covers it` : `${FILES.notDocumented} says it needs none`}. ` +
          `Fix: take it out of ${FILES.pageComing}.`,
      );
    }
    if (pages.length > 0 && inputs.reviewed[feature.id] !== feature.hash) {
      const what = Object.hasOwn(inputs.reviewed, feature.id)
        ? 'has changed since its page was last checked against the app'
        : 'has never been checked against the app';
      add(
        'unreviewed',
        fileOf(pages[0]),
        `${label(feature.id)} ${what}. Fix: follow the page in Offlane and correct it, then run ` +
          `npm run docs:reviewed -- ${feature.id}`,
      );
    }
  }

  for (const id of Object.keys(inputs.notDocumented)) {
    if (!byId.has(id)) {
      add('unknown-feature', FILES.notDocumented, `${id} is no feature in ${FILES.features}. Fix: take it out.`);
    }
  }
  for (const id of coming) {
    if (!byId.has(id)) {
      add('unknown-feature', FILES.pageComing, `${id} is no feature in ${FILES.features}. Fix: take it out.`);
    }
  }
  for (const id of Object.keys(inputs.reviewed)) {
    if (!byId.has(id)) {
      add('unknown-feature', FILES.reviewed, `${id} is no feature in ${FILES.features}. Fix: take it out.`);
    }
  }

  for (const page of inputs.pages) {
    for (const id of page.covers) {
      if (!byId.has(id)) {
        add(
          'unknown-feature',
          fileOf(page),
          `covers ${id}, which isn't in ${FILES.features}. Fix: correct the id, or take it out of covers ` +
            'if the app no longer has it.',
        );
      }
    }
    for (const id of page.named) {
      if (!byId.has(id)) {
        add('unknown-feature', fileOf(page), `names ${id} in a block, which isn't in ${FILES.features}. Fix: correct the id.`);
      }
    }
  }

  checkShots(inputs, add);
  checkMoved(inputs, add);
  checkAppFeatures(inputs, add);
  for (const problem of checkLinks(inputs.pages, inputs.moved)) add('broken-link', problem.file, problem.message);
  return findings;
}

/**
 * Every <Shot> has its picture, and every picture is shown somewhere: on a
 * page of the docs, or on one of the site's own pages, such as the home page.
 * Pictures are taken as pages are written, so one that no page shows yet is
 * only a warning.
 * @param {Inputs} inputs
 * @param {(kind: string, file: string, message: string, level?: Level) => void} add
 */
function checkShots(inputs, add) {
  const used = new Set([...inputs.pages.flatMap((page) => page.shots), ...(inputs.siteShots ?? [])]);
  const files = new Set(inputs.shotFiles);
  for (const page of inputs.pages) {
    for (const id of new Set(page.shots)) {
      const shot = Object.hasOwn(inputs.shots, id) ? inputs.shots[id] : undefined;
      if (!shot) {
        add('missing-shot', fileOf(page), `shows <Shot id="${id}">, which has no picture in ${FILES.shots}. Fix: take the screenshot and add it.`);
      } else if (!files.has(shot.file)) {
        add('missing-shot', fileOf(page), `shows ${id}, whose file ${FILES.shotFiles}/${shot.file} isn't there. Fix: add the file, or correct ${FILES.shots}.`);
      }
    }
  }
  for (const [id, shot] of Object.entries(inputs.shots)) {
    if (!used.has(id)) {
      add(
        'unused-shot',
        FILES.shots,
        `${id} is shown on no page. Fix: show it with <Shot id="${id}">, or take it out of ${FILES.shots} and delete ${FILES.shotFiles}/${shot.file}.`,
        'warning',
      );
    }
  }
  const listed = new Set(Object.values(inputs.shots).map((shot) => shot.file));
  for (const file of inputs.shotFiles) {
    if (!listed.has(file)) {
      add('unused-shot', `${FILES.shotFiles}/${file}`, `isn't in ${FILES.shots}, so no page can show it. Fix: delete it, or add it to ${FILES.shots}.`);
    }
  }
}

/**
 * Old ids and addresses lead to ones that are there.
 * @param {Inputs} inputs
 * @param {(kind: string, file: string, message: string) => void} add
 */
function checkMoved(inputs, add) {
  const features = new Set(inputs.features.map((feature) => feature.id));
  const names = new Set(inputs.pages.map((page) => page.name));
  for (const [from, to] of Object.entries(inputs.moved.features ?? {})) {
    if (!features.has(followMoves(to, inputs.moved.features ?? {}))) {
      add('broken-link', FILES.moved, `${from} leads to ${to}, which is no feature. Fix: point it at the id that took its place.`);
    }
  }
  for (const [from, to] of Object.entries(inputs.moved.pages ?? {})) {
    if (!names.has(followMoves(to, inputs.moved.pages ?? {}))) {
      add('broken-link', FILES.moved, `the page ${from} leads to ${to}, which is no page. Fix: point it at the page that took its place.`);
    }
    if (names.has(from)) {
      add('broken-link', FILES.moved, `the page ${from} is listed as moved, but a page still has that name. Fix: take it out of moved.json, or rename the page.`);
    }
  }
}

/**
 * content/features.json has the hand-kept features as they are now.
 * @param {Inputs} inputs
 * @param {(kind: string, file: string, message: string) => void} add
 */
function checkAppFeatures(inputs, add) {
  const byId = new Map(inputs.features.map((feature) => [feature.id, /** @type {Record<string, unknown>} */ (feature)]));
  const same = (/** @type {Record<string, unknown>} */ a, /** @type {Record<string, unknown>} */ b) =>
    Object.keys({ ...a, ...b }).every((key) => key === 'hash' || JSON.stringify(a[key]) === JSON.stringify(b[key]));
  for (const kept of inputs.appFeatures) {
    const listed = byId.get(String(kept.id));
    if (!listed || !same(kept, listed)) {
      add(
        'stale-features',
        FILES.features,
        `${String(kept.id)} isn't as ${FILES.appFeatures} has it. Fix: run npm run docs:sync -- --from ${FILES.features}`,
      );
    }
  }
}

/**
 * Every link from a page leads to a page, a section of it, or something else
 * the docs serve. Nothing may lead to /api: the site passes all of it to
 * another server.
 * @param {readonly DocPage[]} pages
 * @param {Inputs['moved']} moved
 * @returns {{ file: string, message: string }[]}
 */
export function checkLinks(pages, moved = {}) {
  const byUrl = new Map(pages.map((page) => [page.url, page]));
  const covered = new Set(pages.flatMap((page) => (page.draft ? [] : page.covers)));
  const problems = [];
  for (const page of pages) {
    for (const href of page.links) {
      const problem = checkLink(page, href, byUrl, covered, moved.features ?? {});
      if (problem) problems.push({ file: fileOf(page), message: `${href} ${problem}.` });
    }
  }
  return problems;
}

/** A link's address and #section, apart and with escapes undone. */
function split(/** @type {string} */ href) {
  const at = href.indexOf('#');
  const decode = (/** @type {string} */ value) => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };
  const path = (at === -1 ? href : href.slice(0, at)).replace(/\?.*$/, '');
  return { path: decode(path), hash: at === -1 ? null : decode(href.slice(at + 1)) };
}

/**
 * @param {DocPage} from
 * @param {string} href
 * @param {Map<string, DocPage>} byUrl
 * @param {Set<string>} covered
 * @param {Readonly<Record<string, string>>} movedFeatures
 */
function checkLink(from, href, byUrl, covered, movedFeatures) {
  const { path, hash } = split(href);
  if (path === '/api' || path.startsWith('/api/')) {
    return 'leads to /api, which the site passes to another server. Fix: link to something else';
  }
  if (path === '') {
    return hash === null || hash === '' || from.sections.includes(hash)
      ? null
      : 'names no heading on this page. Fix: use the id of one of its headings';
  }
  if (path !== '/docs' && !path.startsWith('/docs/')) return null;
  if (['/docs/search', '/docs/llms.txt', '/docs/llms-full.txt'].includes(path)) return null;
  if (path.startsWith('/docs/go/')) {
    const id = followMoves(path.slice('/docs/go/'.length), movedFeatures);
    return covered.has(id) ? null : 'names a feature that no page (other than a draft) covers. Fix: link to the page itself';
  }
  const target = byUrl.get(
    path === '/docs/index.md' ? '/docs' : path.endsWith('.md') ? path.slice(0, -'.md'.length) : path.replace(/\/$/, ''),
  );
  if (!target) return 'leads to no page. Fix: correct the address';
  if (target.draft && !from.draft) return 'leads to a draft, which production leaves out. Fix: publish that page first';
  if (hash !== null && hash !== '' && !target.sections.includes(hash)) {
    return `names no heading on ${target.url}. Fix: use the id of one of its headings`;
  }
  return null;
}

/** Everything the check reads, from a project's root. */
export function readInputs(/** @type {string} */ root) {
  const shotDir = join(root, FILES.shotFiles);
  return /** @type {Inputs} */ ({
    pages: readPages(join(root, FILES.content)),
    features: /** @type {{ features: Feature[] }} */ (readJson(root, FILES.features)).features,
    appFeatures: /** @type {{ features: Record<string, unknown>[] }} */ (readJson(root, FILES.appFeatures, { features: [] })).features,
    notDocumented: readJson(root, FILES.notDocumented, {}),
    pageComing: readJson(root, FILES.pageComing, []),
    reviewed: readJson(root, FILES.reviewed, {}),
    moved: readJson(root, FILES.moved, {}),
    shots: readJson(root, FILES.shots, {}),
    shotFiles: existsSync(shotDir) ? readdirSync(shotDir).filter((name) => !name.startsWith('.')).sort() : [],
    siteShots: readSiteShots(root),
  });
}

/** The pictures the site's own pages show, by id: each one the home page
 *  names in a call to its picture(), such as picture('launcher-search', …). */
function readSiteShots(/** @type {string} */ root) {
  const file = join(root, FILES.siteShots);
  if (!existsSync(file)) return [];
  return [...readFileSync(file, 'utf8').matchAll(/\bpicture\(\s*'([^']+)'/g)].map(([, id]) => id);
}

/** How many of each kind of problem there are, as lines of a table. */
export function summary(/** @type {readonly Finding[]} */ findings) {
  /** @type {Map<string, Record<Level, number>>} */
  const counts = new Map();
  for (const finding of findings) {
    const row = counts.get(finding.kind) ?? { error: 0, warning: 0, note: 0 };
    row[finding.level] += 1;
    counts.set(finding.kind, row);
  }
  const lines = [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([kind, row]) => `  ${kind.padEnd(22)} ${String(row.error).padStart(5)} ${String(row.warning).padStart(8)} ${String(row.note).padStart(6)}`);
  return [`  ${'kind'.padEnd(22)} ${'errors'.padStart(5)} ${'warnings'.padStart(8)} ${'notes'.padStart(6)}`, ...lines];
}

/** The search index's size per page, from a build, if there has been one. */
function searchSize(/** @type {string} */ root, /** @type {number} */ pages) {
  const file = ['.next/server/app/docs/search.body'].map((path) => join(root, path)).find(existsSync);
  if (!file || pages === 0) return null;
  const body = readFileSync(file);
  const gzipped = gzipSync(body).length;
  return { raw: body.length, gzipped, pages, perPage: Math.round(gzipped / pages) };
}

/** Runs the check; gives the exit code. */
export function main(/** @type {string[]} */ argv, /** @type {string} */ root = process.cwd()) {
  const { flags } = parseArgs(argv);
  const inputs = readInputs(root);
  const findings = check(inputs, { strict: flags.strict === true });
  const order = { error: 0, warning: 1, note: 2 };
  const sorted = [...findings].sort((a, b) => order[a.level] - order[b.level] || a.file.localeCompare(b.file));

  if (flags.report === true) {
    console.log(`${inputs.pages.length} pages, ${inputs.features.length} features.`);
    for (const line of summary(findings)) console.log(line);
    const size = searchSize(root, inputs.pages.length);
    if (size) {
      console.log(
        `Search index: ${size.raw} bytes, ${size.gzipped} gzipped, about ${size.perPage} gzipped bytes a page.`,
      );
    }
    return 0;
  }

  for (const finding of sorted) console.log(`${finding.level.padEnd(7)} ${finding.file}: ${finding.message}`);
  const errors = findings.filter((finding) => finding.level === 'error').length;
  const warnings = findings.filter((finding) => finding.level === 'warning').length;
  console.log(`\n${errors} errors, ${warnings} warnings.${errors > 0 ? '' : ' The docs pass.'}`);
  return errors > 0 ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exit(main(process.argv.slice(2)));
}
