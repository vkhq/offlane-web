// @ts-check
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { FILES, compareVersions, parseArgs, readJson } from './files.mjs';

// node scripts/docs/release.mjs <find | prepare | shots | pr> [flags]
//
// What .github/workflows/docs-release.yml does when Offlane has a release
// newer than the one the docs describe, kept here so that it can be tested
// and the workflow stays a list of steps:
//
//   find      which release to bring the docs up to, if any, and whether a
//             pull request for it is open already;
//   prepare   docs:sync and docs:check for that release, and a report of what
//             the docs need because of it;
//   shots     starts the screenshots workflow for it, on the branch made;
//   pr        opens the one pull request with the report as its text, or
//             updates the one that is open.
//
// The release notes and everything in the features list are other people's
// text as far as this is concerned: they are escaped before they go into the
// report's Markdown, and nothing of theirs is ever run or put into a shell.
//
// The workflow's find job runs without npm ci, so nothing here may import a
// package from npm at the top, or a module that does: check.mjs and sync.mjs
// are imported only by the commands that need them, once the packages are in.

/** The repository whose releases the docs follow. */
export const APP_REPO = 'vkhq/offlane-app';

/** The branch the pull request is made from: one, whatever the release, so
 *  that there is never more than one request open. The screenshots workflow
 *  commits only to claude/* branches, hence the name. */
export const BRANCH = 'claude/docs-new-release';

/** The most a pull request's text may be, less room for the line that says
 *  the rest is in the run's summary. */
const MAX_BODY = 60_000;

/** A release's version, such as 1.12.0 from v1.12.0, or null if its tag is
 *  no plain version. */
export function versionOf(/** @type {unknown} */ tag) {
  const match = typeof tag === 'string' ? /^v?(\d+\.\d+\.\d+)$/.exec(tag.trim()) : null;
  return match ? match[1] : null;
}

/**
 * @typedef {{ version: string, notes: string }} Release
 * @typedef {Record<string, unknown> & { id: string, kind: string, name: string, hash: string }} Feature
 * @typedef {{ v?: number, core?: string, app?: string, features: Feature[] }} FeaturesFile
 */

/**
 * The published releases, newest first: not drafts, not pre-releases, and
 * only those whose tag is a plain version.
 * @param {unknown[]} raw what GitHub's API gives for a repository's releases
 * @returns {Release[]}
 */
export function releasesFrom(raw) {
  /** @type {Release[]} */
  const releases = [];
  for (const item of raw) {
    const release = /** @type {{ tag_name?: unknown, draft?: unknown, prerelease?: unknown, body?: unknown }} */ (item ?? {});
    const version = versionOf(release.tag_name);
    if (version === null || release.draft === true || release.prerelease === true) continue;
    releases.push({ version, notes: typeof release.body === 'string' ? release.body : '' });
  }
  return releases.sort((a, b) => compareVersions(b.version, a.version));
}

/**
 * Which release to bring the docs up to. With a version asked for by hand,
 * that one, which must be a release newer than the docs; otherwise the newest
 * release, if it is newer. When a pull request is open for it already, a run
 * on the schedule leaves it be, while one by hand makes it again.
 * @param {{ releases: readonly Release[], docs: string, asked?: string, open?: string | null }} input
 *   `docs` is the version content/features.json describes on the default
 *   branch, and `open` the one the open pull request's branch does, if any.
 * @returns {{ version: string | null, reason: string }}
 */
export function pickRelease({ releases, docs, asked = '', open = null }) {
  if (asked.trim() !== '') {
    const version = versionOf(asked);
    if (version === null) throw new Error(`${JSON.stringify(asked)} is no version such as 1.12.0.`);
    if (!releases.some((release) => release.version === version)) {
      throw new Error(`Offlane has no published release ${version}.`);
    }
    if (compareVersions(version, docs) <= 0) {
      throw new Error(`The docs already describe Offlane ${docs}, which ${version} is not newer than.`);
    }
    return { version, reason: `Offlane ${version} was asked for.` };
  }
  const newest = releases[0];
  if (!newest || compareVersions(newest.version, docs) <= 0) {
    return { version: null, reason: `The docs describe Offlane ${docs}, and no release is newer.` };
  }
  if (open !== null && compareVersions(open, newest.version) >= 0) {
    return { version: null, reason: `The pull request for Offlane ${open} is open already.` };
  }
  return { version: newest.version, reason: `Offlane ${newest.version} is newer than ${docs}, which the docs describe.` };
}

/**
 * Text made safe to put into Markdown: every character Markdown or GitHub
 * would read as more than itself is escaped, so it shows as written and does
 * nothing else. The @ and # become entities, as GitHub turns @name into a
 * notification and #12 into a link even after a backslash.
 */
export function escapeMarkdown(/** @type {unknown} */ value) {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/#/g, '&#35;')
    .replace(/@/g, '&#64;')
    .replace(/[\\`*_{}[\]()+\-.!|~:=]/g, '\\$&');
}

/** An id as code if it is a plain id, which it should always be; escaped
 *  text if it is anything else. */
function idText(/** @type {string} */ id) {
  return /^[a-z]+:[a-z0-9][a-z0-9._-]*$/i.test(id) ? `\`${id}\`` : escapeMarkdown(id);
}

/**
 * Whether a piece of text has any of the words in a list. The list is the
 * DOCS_SKIP_WORDS variable: words or phrases separated by commas or lines,
 * matched whole and in any case.
 * @param {string | undefined} list
 * @returns {(text: string) => boolean}
 */
export function skipMatcher(list) {
  const words = (list ?? '')
    .split(/[,\n]/)
    .map((word) => word.trim())
    .filter((word) => word !== '');
  if (words.length === 0) return () => false;
  const patterns = words.map(
    (word) =>
      new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}(?![\\p{L}\\p{N}])`, 'iu'),
  );
  return (text) => patterns.some((pattern) => pattern.test(text));
}

/**
 * A release's notes as Markdown made from their text: each line escaped, its
 * list marks and headings kept as such, and the lines to be skipped left out.
 * @param {string} notes
 * @param {(text: string) => boolean} skip
 */
export function notesToMarkdown(notes, skip) {
  /** @type {string[]} */
  const lines = [];
  for (const raw of notes.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === '') {
      if (lines.length > 0 && lines.at(-1) !== '') lines.push('');
      continue;
    }
    if (skip(line)) continue;
    const item = /^(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line);
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (item) lines.push(`- ${escapeMarkdown(item[1])}`);
    else if (heading) lines.push(`**${escapeMarkdown(heading[1].replace(/\s#+$/, ''))}**`);
    else lines.push(escapeMarkdown(line));
  }
  while (lines.at(-1) === '') lines.pop();
  return lines.join('\n');
}

/**
 * @typedef {{ key: string, label?: unknown, kind?: unknown, value?: unknown, choices?: unknown }} Option
 * @typedef {{ what: string, before: string, after: string }} Change
 */

/** An option as one line: its label, kind, default and choices. */
function optionText(/** @type {Option | undefined} */ option) {
  if (!option) return '';
  const parts = [`${String(option.label ?? option.key)} (${String(option.kind ?? 'option')})`];
  if (option.value !== undefined) parts.push(`starts at ${JSON.stringify(option.value)}`);
  if (Array.isArray(option.choices)) parts.push(`choices ${option.choices.map(String).join(', ')}`);
  return parts.join(', ');
}

/** What tells two features apart, other than their hashes, as rows. */
export function changesBetween(/** @type {Feature} */ before, /** @type {Feature} */ after) {
  /** @type {Change[]} */
  const changes = [];
  const text = (/** @type {unknown} */ value) =>
    value === undefined ? '' : Array.isArray(value) ? value.map(String).join(', ') : typeof value === 'string' ? value : JSON.stringify(value);
  for (const key of ['name', 'description', 'group', 'needs']) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      changes.push({ what: key[0].toUpperCase() + key.slice(1), before: text(before[key]), after: text(after[key]) });
    }
  }
  const options = (/** @type {Feature} */ feature) =>
    new Map((Array.isArray(feature.options) ? /** @type {Option[]} */ (feature.options) : []).map((option) => [String(option.key), option]));
  const [was, now] = [options(before), options(after)];
  for (const key of new Set([...was.keys(), ...now.keys()])) {
    if (JSON.stringify(was.get(key)) !== JSON.stringify(now.get(key))) {
      changes.push({ what: `Option ${key}`, before: optionText(was.get(key)), after: optionText(now.get(key)) });
    }
  }
  const known = new Set(['id', 'kind', 'hash', 'name', 'description', 'group', 'needs', 'options']);
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (!known.has(key) && JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      changes.push({ what: key, before: text(before[key]), after: text(after[key]) });
    }
  }
  return changes;
}

/**
 * How the features of one release differ from another's.
 * @param {readonly Feature[]} before
 * @param {readonly Feature[]} after
 */
export function diffFeatures(before, after) {
  const was = new Map(before.map((feature) => [feature.id, feature]));
  const now = new Map(after.map((feature) => [feature.id, feature]));
  return {
    added: after.filter((feature) => !was.has(feature.id)),
    changed: after.flatMap((feature) => {
      const old = was.get(feature.id);
      return old && old.hash !== feature.hash ? [{ before: old, after: feature, changes: changesBetween(old, feature) }] : [];
    }),
    gone: before.filter((feature) => !now.has(feature.id)),
  };
}

/**
 * @typedef {object} ReportInput
 * @property {string} version the release the docs are brought up to
 * @property {FeaturesFile} before content/features.json on the default branch
 * @property {FeaturesFile} after content/features.json after docs:sync
 * @property {string | null} syncProblem why docs:sync couldn't read the release's features, if it couldn't
 * @property {readonly { path: string, url: string, covers: readonly string[] }[]} pages
 * @property {readonly { level: string, kind: string }[]} findings docs:check's, after docs:sync
 * @property {readonly string[]} checkSummary docs:check's counts, as lines
 * @property {readonly Release[]} releases those newer than the docs, up to `version`
 * @property {string | null} notesProblem why the release notes couldn't be read, if they couldn't
 * @property {(text: string) => boolean} skip
 */

/** The report of what the docs need because of a release, in Markdown.
 *  @param {ReportInput} input */
export function buildReport(input) {
  const { skip } = input;
  const pagesOf = (/** @type {string} */ id) => input.pages.filter((page) => page.covers.includes(id));
  const pageLinks = (/** @type {string} */ id) =>
    pagesOf(id)
      .map((page) => `\`${FILES.content}/${page.path.replace(/`/g, '')}\``)
      .join(', ');
  const name = (/** @type {Feature} */ feature) => `${escapeMarkdown(feature.name)} (${idText(feature.id)})`;
  // A feature whose name or text has a word to be skipped is left out, as a
  // line of the notes is.
  const shown = (/** @type {Feature} */ feature) =>
    !skip([feature.id, feature.name, feature.description].filter((part) => typeof part === 'string').join(' '));
  const diff = diffFeatures(input.before.features, input.after.features);
  const added = diff.added.filter(shown);
  const changed = diff.changed.filter((change) => shown(change.before) && shown(change.after));
  const gone = diff.gone.filter(shown);

  const lines = [`# The docs and Offlane ${input.version}`, ''];
  lines.push(
    `The docs describe Offlane ${escapeMarkdown(input.before.app ?? 'unknown')} (core ${escapeMarkdown(input.before.core ?? 'unknown')}). ` +
      `This brings \`${FILES.features}\` up to Offlane ${input.version}` +
      (input.syncProblem === null ? ` (core ${escapeMarkdown(input.after.core ?? 'unknown')}). ` : '. ') +
      'Read what follows, correct the pages, then run `npm run docs:reviewed` for each feature whose page you followed in the app.',
    '',
  );
  if (input.syncProblem !== null) {
    lines.push(
      '> [!WARNING]',
      `> This release's features couldn't be read, so the list of features is as it was and only its app version has moved on. What docs:sync said: ${escapeMarkdown(input.syncProblem)}`,
      '',
    );
  }

  const uncovered = added.filter((feature) => pagesOf(feature.id).length === 0);
  lines.push(`## New features no page covers (${uncovered.length})`, '');
  if (uncovered.length === 0) lines.push('None.');
  for (const feature of uncovered) {
    const about = typeof feature.description === 'string' ? `: ${escapeMarkdown(feature.description)}` : '';
    lines.push(`- ${name(feature)}, a ${escapeMarkdown(feature.kind)}${about}`);
  }
  const coveredNew = added.filter((feature) => pagesOf(feature.id).length > 0);
  if (coveredNew.length > 0) {
    lines.push('', 'New, and on a page already:', '');
    for (const feature of coveredNew) lines.push(`- ${name(feature)}, on ${pageLinks(feature.id)}`);
  }
  lines.push('');

  lines.push(`## Features that changed (${changed.length})`, '');
  if (changed.length === 0) lines.push('None.', '');
  for (const { before, after, changes } of changed) {
    const where = pagesOf(after.id).length > 0 ? `Read again: ${pageLinks(after.id)}` : 'No page covers it.';
    lines.push(`### ${name(after)}`, '', where, '');
    if (changes.length === 0) {
      lines.push(`Something the list doesn't show has changed: its hash went from \`${escapeMarkdown(before.hash)}\` to \`${escapeMarkdown(after.hash)}\`.`, '');
      continue;
    }
    lines.push('| | Before | After |', '| --- | --- | --- |');
    for (const change of changes) {
      lines.push(`| ${escapeMarkdown(change.what)} | ${escapeMarkdown(change.before) || '(none)'} | ${escapeMarkdown(change.after) || '(none)'} |`);
    }
    lines.push('');
  }

  lines.push(`## Features gone (${gone.length})`, '');
  if (gone.length === 0) lines.push('None.');
  for (const feature of gone) {
    const where = pagesOf(feature.id).length > 0 ? `; take it out of the covers of ${pageLinks(feature.id)}` : '';
    lines.push(`- ${name(feature)}${where}`);
  }
  lines.push('');

  const errors = input.findings.filter((finding) => finding.level === 'error').length;
  const warnings = input.findings.filter((finding) => finding.level === 'warning').length;
  lines.push(
    '## The docs check',
    '',
    `\`npm run docs:check\` finds ${errors} errors and ${warnings} warnings on this branch; run it to see each with its fix.`,
    '',
    '```text',
    ...input.checkSummary,
    '```',
    '',
  );

  lines.push('## Release notes', '');
  if (input.notesProblem !== null) lines.push(escapeMarkdown(input.notesProblem), '');
  for (const release of input.releases) {
    const notes = notesToMarkdown(release.notes, skip);
    lines.push(`### Offlane ${release.version}`, '', notes === '' ? 'No notes.' : notes, '');
  }
  return lines.join('\n');
}

/** The pull request's title for a release. */
export function titleFor(/** @type {string} */ version) {
  return `Docs for Offlane ${version}`;
}

/** What the report says about the screenshots, from how starting them went. */
export function shotsSection(/** @type {string} */ state, /** @type {string} */ version) {
  const text = {
    started: `The screenshots workflow is taking them on Offlane ${version}; it commits the pictures that changed to this branch.`,
    missing: "The screenshots weren't taken: the screenshots workflow isn't on this branch yet.",
    failed: `The screenshots workflow couldn't be started. Start it by hand: Actions, Screenshots, Run workflow, with version ${version} and branch ${BRANCH}.`,
    unchanged: 'The features list on this branch was already up to date, so the screenshots weren’t taken again.',
  }[state];
  return text ? `## Screenshots\n\n${text}\n` : '';
}

/** The pull request's text: the report and what happened to the screenshots,
 *  cut short at a line if it is longer than GitHub takes. */
export function bodyFor(/** @type {string} */ report, /** @type {string} */ shots) {
  const notesAt = report.indexOf('\n## Release notes');
  const whole = notesAt === -1 ? `${report}\n${shots}` : `${report.slice(0, notesAt)}\n${shots}${report.slice(notesAt)}`;
  if (whole.length <= MAX_BODY) return whole;
  const cut = whole.slice(0, whole.lastIndexOf('\n', MAX_BODY));
  return `${cut}\n\n…the rest of the report is in the summary of the run that made it.\n`;
}

/**
 * @typedef {(method: string, path: string, body?: unknown) => Promise<{ status: number, data: any }>} Api
 */

/** GitHub's REST API, with the workflow's token. */
export function githubApi(/** @type {string | undefined} */ token) {
  /** @type {Api} */
  return async (method, path, body) => {
    const response = await fetch(`https://api.github.com${path}`, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { message: text };
    }
    return { status: response.status, data };
  };
}

/** The app's releases, newest first, up to three hundred of them. */
export async function fetchReleases(/** @type {Api} */ api) {
  /** @type {unknown[]} */
  const all = [];
  for (let page = 1; page <= 3; page += 1) {
    const { status, data } = await api('GET', `/repos/${APP_REPO}/releases?per_page=100&page=${page}`);
    if (status !== 200 || !Array.isArray(data)) throw new Error(`GitHub answered ${status} for ${APP_REPO}'s releases.`);
    all.push(...data);
    if (data.length < 100) break;
  }
  return releasesFrom(all);
}

/** The open pull request from the release branch, if there is one. */
export async function openPullRequest(/** @type {Api} */ api, /** @type {string} */ repo) {
  const owner = repo.split('/')[0];
  const { status, data } = await api('GET', `/repos/${repo}/pulls?state=open&head=${encodeURIComponent(`${owner}:${BRANCH}`)}&per_page=10`);
  if (status !== 200 || !Array.isArray(data)) throw new Error(`GitHub answered ${status} for the open pull requests.`);
  return data.length > 0 ? /** @type {{ number: number }} */ (data[0]) : null;
}

/** The version content/features.json describes on a branch, or null. */
async function versionOnBranch(/** @type {Api} */ api, /** @type {string} */ repo, /** @type {string} */ branch) {
  const { status, data } = await api('GET', `/repos/${repo}/contents/${FILES.features}?ref=${encodeURIComponent(branch)}`);
  if (status !== 200 || typeof data?.content !== 'string') return null;
  try {
    return versionOf(JSON.parse(Buffer.from(data.content, 'base64').toString('utf8')).app);
  } catch {
    return null;
  }
}

/** The repository's default branch, which the pull request goes into. */
async function defaultBranch(/** @type {Api} */ api, /** @type {string} */ repo) {
  const { status, data } = await api('GET', `/repos/${repo}`);
  if (status !== 200 || typeof data?.default_branch !== 'string') throw new Error(`GitHub answered ${status} for ${repo}.`);
  return /** @type {string} */ (data.default_branch);
}

/** The setting to turn on when the workflow's token may not open a pull request. */
export const PR_SETTING =
  'Turn on "Allow GitHub Actions to create and approve pull requests" in the repository\'s Settings, Actions, General, Workflow permissions.';

/**
 * Opens the pull request, or updates the one that is open; never a second.
 * @param {Api} api
 * @param {{ repo: string, base: string, version: string, body: string }} input
 * @returns {Promise<{ number: number, opened: boolean }>}
 */
export async function upsertPullRequest(api, { repo, base, version, body }) {
  const open = await openPullRequest(api, repo);
  const fields = { title: titleFor(version), body, base };
  if (open !== null) {
    const { status, data } = await api('PATCH', `/repos/${repo}/pulls/${open.number}`, fields);
    if (status !== 200) throw new Error(`GitHub answered ${status} to updating pull request ${open.number}: ${String(data?.message ?? '')}`);
    return { number: open.number, opened: false };
  }
  const { status, data } = await api('POST', `/repos/${repo}/pulls`, { ...fields, head: BRANCH, maintainer_can_modify: true });
  if (status === 403 && /not permitted to create or approve pull requests/i.test(String(data?.message ?? ''))) {
    throw new Error(PR_SETTING);
  }
  if (status !== 201) throw new Error(`GitHub answered ${status} to opening the pull request: ${String(data?.message ?? '')}`);
  return { number: Number(data.number), opened: true };
}

/** Starts the screenshots workflow for a release, on the release branch. */
export async function startShots(/** @type {Api} */ api, /** @type {{ repo: string, version: string }} */ { repo, version }) {
  const { status, data } = await api('POST', `/repos/${repo}/actions/workflows/shots.yml/dispatches`, {
    ref: BRANCH,
    inputs: { version, branch: BRANCH },
  });
  if (status !== 204) throw new Error(`GitHub answered ${status} to starting the screenshots: ${String(data?.message ?? '')}`);
}

/** Runs docs:sync for a release, and gives why it couldn't read the
 *  release's features, if it couldn't. Then the features list is made again
 *  from itself with the new app version, so the rest can go on. */
export async function syncRelease(/** @type {string} */ version, /** @type {string} */ root) {
  const { main: sync } = await import('./sync.mjs');
  /** @type {string[]} */
  const said = [];
  const error = console.error;
  console.error = (...args) => {
    said.push(args.map(String).join(' '));
    error(...args);
  };
  let code;
  try {
    code = await sync([version], root);
  } finally {
    console.error = error;
  }
  if (code === 0) return null;
  const again = await sync([version, '--from', FILES.features], root);
  if (again !== 0) throw new Error(`docs:sync couldn't make ${FILES.features} for Offlane ${version}.`);
  return said.join(' ') || `docs:sync couldn't read Offlane ${version}'s features.`;
}

/** Writes a step's outputs for the workflow, or prints them outside one. */
function output(/** @type {Record<string, string>} */ values, /** @type {NodeJS.ProcessEnv} */ env) {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value.replace(/[\r\n]/g, ' ')}`);
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `${lines.join('\n')}\n`);
  else console.log(lines.join('\n'));
}

/** The value of a flag that must be there. */
function need(/** @type {Record<string, string | true>} */ flags, /** @type {string} */ name) {
  const value = flags[name];
  if (typeof value !== 'string' || value === '') throw new Error(`--${name} is needed.`);
  return value;
}

/**
 * Runs one command; gives the exit code.
 * @param {string[]} argv
 * @param {{ root?: string, env?: NodeJS.ProcessEnv, api?: Api }} context
 */
export async function main(argv, { root = process.cwd(), env = process.env, api } = {}) {
  const { flags, rest } = parseArgs(argv, ['version', 'before', 'out', 'report', 'shots', 'base']);
  const github = api ?? githubApi(env.GITHUB_TOKEN);
  const repo = env.GITHUB_REPOSITORY ?? '';
  const command = rest[0];

  if (command === 'find') {
    const docs = String(/** @type {FeaturesFile} */ (readJson(root, FILES.features)).app ?? '0.0.0');
    const open = await openPullRequest(github, repo);
    const openVersion = open === null ? null : await versionOnBranch(github, repo, BRANCH);
    const asked = typeof flags.version === 'string' ? flags.version : '';
    const pick = pickRelease({ releases: await fetchReleases(github), docs, asked, open: openVersion });
    console.log(pick.reason);
    output({ version: pick.version ?? '', reuse: open === null ? 'false' : 'true' }, env);
    return 0;
  }

  if (command === 'prepare') {
    const version = versionOf(need(flags, 'version'));
    if (version === null) throw new Error('--version is no version such as 1.12.0.');
    const before = /** @type {FeaturesFile} */ (JSON.parse(readFileSync(need(flags, 'before'), 'utf8')));
    const syncProblem = await syncRelease(version, root);
    const { check, readInputs, summary } = await import('./check.mjs');
    const inputs = readInputs(root);
    const findings = check(inputs);
    /** @type {Release[]} */
    let releases = [];
    /** @type {string | null} */
    let notesProblem = null;
    try {
      releases = (await fetchReleases(github)).filter(
        (release) => compareVersions(release.version, before.app ?? '0.0.0') > 0 && compareVersions(release.version, version) <= 0,
      );
    } catch (error) {
      notesProblem = `The release notes couldn't be read: ${error instanceof Error ? error.message : String(error)}`;
    }
    const report = buildReport({
      version,
      before,
      after: /** @type {FeaturesFile} */ (readJson(root, FILES.features)),
      syncProblem,
      pages: inputs.pages,
      findings,
      checkSummary: summary(findings),
      releases,
      notesProblem,
      skip: skipMatcher(env.DOCS_SKIP_WORDS),
    });
    writeFileSync(need(flags, 'out'), report);
    output({ shots: existsSync(join(root, '.github/workflows/shots.yml')) ? 'true' : 'false' }, env);
    return 0;
  }

  if (command === 'shots') {
    const version = versionOf(need(flags, 'version'));
    if (version === null) throw new Error('--version is no version such as 1.12.0.');
    await startShots(github, { repo, version });
    console.log(`Started the screenshots for Offlane ${version} on ${BRANCH}.`);
    return 0;
  }

  if (command === 'pr') {
    const version = versionOf(need(flags, 'version'));
    if (version === null) throw new Error('--version is no version such as 1.12.0.');
    const report = readFileSync(need(flags, 'report'), 'utf8');
    const body = bodyFor(report, shotsSection(typeof flags.shots === 'string' ? flags.shots : '', version));
    const base = typeof flags.base === 'string' && flags.base !== '' ? flags.base : await defaultBranch(github, repo);
    const result = await upsertPullRequest(github, { repo, base, version, body });
    console.log(`${result.opened ? 'Opened' : 'Updated'} pull request ${result.number}.`);
    return 0;
  }

  console.error('Say which: find, prepare, shots or pr.');
  return 1;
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
