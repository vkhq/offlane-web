import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { check, readInputs, summary } from './check.mjs';
import {
  BRANCH,
  PR_SETTING,
  bodyFor,
  buildReport,
  diffFeatures,
  escapeMarkdown,
  main,
  notesToMarkdown,
  pickRelease,
  releasesFrom,
  shotsSection,
  skipMatcher,
  startShots,
  upsertPullRequest,
} from './release.mjs';

const releases = releasesFrom([
  { tag_name: 'v1.11.0', body: 'Eleven.' },
  { tag_name: 'v1.13.0-beta.1', prerelease: true, body: 'Beta.' },
  { tag_name: 'v1.12.0', body: 'Twelve.' },
  { tag_name: 'v1.14.0', draft: true, body: 'Draft.' },
  { tag_name: 'nightly', body: 'Nightly.' },
]);

describe('which release the docs are brought up to', () => {
  it('reads only published releases with plain versions, newest first', () => {
    expect(releases.map((release) => release.version)).toEqual(['1.12.0', '1.11.0']);
  });

  it('is the newest when it is newer than the docs, and none otherwise', () => {
    expect(pickRelease({ releases, docs: '1.11.0' }).version).toBe('1.12.0');
    expect(pickRelease({ releases, docs: '1.12.0' }).version).toBeNull();
  });

  it('leaves an open pull request for the newest alone, but takes it over for a newer one', () => {
    expect(pickRelease({ releases, docs: '1.10.0', open: '1.12.0' }).version).toBeNull();
    expect(pickRelease({ releases, docs: '1.10.0', open: '1.11.0' }).version).toBe('1.12.0');
  });

  it('is the one asked for by hand, which must be a newer release', () => {
    expect(pickRelease({ releases, docs: '1.10.0', asked: 'v1.11.0', open: '1.12.0' }).version).toBe('1.11.0');
    expect(() => pickRelease({ releases, docs: '1.11.0', asked: '1.11.0' })).toThrow(/not newer/);
    expect(() => pickRelease({ releases, docs: '1.10.0', asked: '1.9.9' })).toThrow(/no published release/);
    expect(() => pickRelease({ releases, docs: '1.10.0', asked: '1.12.0; rm -rf /' })).toThrow(/no version/);
  });
});

describe('other people’s text in the report', () => {
  it('shows as written and does nothing', () => {
    const text = escapeMarkdown('**bold** [link](https://x.test) <img src=x> @someone #12 `code` | pipe\nnext');
    expect(text).not.toMatch(/(?<!\\)[*[\]()`|]/);
    expect(text.replace(/&#?\w+;/g, '')).not.toMatch(/[<>@#\n]/);
    expect(text).toContain('&#64;someone');
    expect(text).toContain('&#35;12');
  });

  it('keeps the notes’ lists and headings, escaped', () => {
    const skip = skipMatcher('');
    expect(notesToMarkdown('## What’s new\n\n- Faster *thing*\n1. Fixed @x', skip)).toBe(
      '**What’s new**\n\n- Faster \\*thing\\*\n- Fixed &#64;x',
    );
  });

  it('leaves out, quietly, the lines with a word to skip', () => {
    const skip = skipMatcher('Secret Thing, hush\n');
    const notes = notesToMarkdown('- New secret  thing\n- Hushed is fine\n- HUSH now\n- Kept', skip);
    expect(notes).toBe('- Hushed is fine\n- Kept');
    expect(skipMatcher(undefined)('anything')).toBe(false);
  });
});

/** content/features.json as it is, and made to look like an earlier
 *  release's: one feature not there yet, one described otherwise with an
 *  option fewer, and one there that has since gone. */
function earlierRelease() {
  const now = JSON.parse(readFileSync('content/features.json', 'utf8'));
  const tools = now.features.filter((feature) => feature.kind === 'tool' && Array.isArray(feature.options) && feature.options.length > 1);
  const [added, changed] = [now.features.find((feature) => feature.kind === 'command'), tools[0]];
  const before = {
    ...now,
    app: '1.10.0',
    core: '1.46.0',
    features: [
      ...now.features
        .filter((feature) => feature.id !== added.id)
        .map((feature) =>
          feature.id === changed.id
            ? { ...feature, description: 'What it used to say.', options: feature.options.slice(1), hash: '000000000000' }
            : feature,
        ),
      { id: 'tool:old-thing', kind: 'tool', group: 'video', name: 'Old Thing', description: 'Gone now.', hash: '111111111111' },
      { id: 'tool:quiet-thing', kind: 'tool', group: 'video', name: 'Quiet Thing', description: 'Not to be named.', hash: '222222222222' },
    ],
  };
  return { now, before, added, changed };
}

describe('the report against an earlier release', () => {
  const { now, before, added, changed } = earlierRelease();
  const inputs = readInputs(process.cwd());
  const findings = check(inputs);
  const report = buildReport({
    version: now.app,
    before,
    after: now,
    syncProblem: null,
    pages: inputs.pages.map((page) => (page.covers.includes(added.id) ? { ...page, covers: page.covers.filter((id) => id !== added.id) } : page)),
    findings,
    checkSummary: summary(findings),
    releases: [{ version: now.app, notes: '## Highlights\n- A new *command*\n- The quiet thing got better\n- Ask @someone' }],
    notesProblem: null,
    skip: skipMatcher('quiet thing'),
  });

  it('finds what changed', () => {
    const diff = diffFeatures(before.features, now.features);
    expect(diff.added.map((feature) => feature.id)).toEqual([added.id]);
    expect(diff.changed.map((change) => change.after.id)).toEqual([changed.id]);
    expect(diff.gone.map((feature) => feature.id)).toEqual(['tool:old-thing', 'tool:quiet-thing']);
  });

  it('lists the new feature no page covers', () => {
    expect(report).toMatch(/## New features no page covers \(1\)/);
    expect(report).toContain(`(\`${added.id}\`)`);
  });

  it('sets the changed feature’s old and new side by side, with the page to read again', () => {
    expect(report).toMatch(/## Features that changed \(1\)/);
    expect(report).toContain(`| Description | What it used to say\\. | ${escapeMarkdown(changed.description)} |`);
    expect(report).toContain(`| Option ${escapeMarkdown(changed.options[0].key)} | (none) |`);
    const page = inputs.pages.find((each) => each.covers.includes(changed.id));
    expect(report).toContain(`Read again: \`content/docs/${page.path}\``);
  });

  it('lists the features gone, and the notes, leaving out what is to be skipped', () => {
    expect(report).toMatch(/## Features gone \(1\)\n\n- Old Thing \(`tool:old-thing`\)/);
    expect(report).toContain('**Highlights**\n- A new \\*command\\*\n- Ask &#64;someone');
    expect(report.toLowerCase()).not.toContain('quiet');
  });

  it('says so when the release’s features couldn’t be read, and goes on', () => {
    const without = buildReport({
      version: '1.12.0',
      before: now,
      after: { ...now, app: '1.12.0' },
      syncProblem: 'Offlane 1.12.0 is built with offlane-core 1.40.0, which has no dist/features.json.',
      pages: inputs.pages,
      findings: [],
      checkSummary: [],
      releases: [{ version: '1.12.0', notes: 'Notes.' }],
      notesProblem: null,
      skip: skipMatcher(''),
    });
    expect(without).toMatch(/couldn't be read, so the list of features is as it was/);
    expect(without).toMatch(/## New features no page covers \(0\)/);
    expect(without).toContain('### Offlane 1.12.0\n\nNotes\\.');
  });

  it('says what happened to the screenshots, before the notes', () => {
    const body = bodyFor(report, shotsSection('missing', now.app));
    expect(body.indexOf('## Screenshots')).toBeLessThan(body.indexOf('## Release notes'));
    expect(body).toContain('isn\'t on this branch yet');
    expect(bodyFor('x\n'.repeat(40_000), '').length).toBeLessThan(65_536);
  });
});

/** A stand-in for GitHub's API that answers from a list and keeps the calls. */
function fakeApi(answers) {
  const calls = [];
  const api = async (method, path, body) => {
    calls.push({ method, path, body });
    const answer = answers.find((each) => each.method === method && path.startsWith(each.path));
    return answer ? { status: answer.status, data: answer.data } : { status: 404, data: { message: 'Not Found' } };
  };
  return { api, calls };
}

describe('the pull request', () => {
  const input = { repo: 'owner/site', base: 'main', version: '1.12.0', body: 'Report.' };

  it('is opened from the one branch when none is open', async () => {
    const { api, calls } = fakeApi([
      { method: 'GET', path: '/repos/owner/site/pulls', status: 200, data: [] },
      { method: 'POST', path: '/repos/owner/site/pulls', status: 201, data: { number: 7 } },
    ]);
    expect(await upsertPullRequest(api, input)).toEqual({ number: 7, opened: true });
    expect(calls[0].path).toContain(encodeURIComponent(`owner:${BRANCH}`));
    expect(calls[1].body).toMatchObject({ head: BRANCH, base: 'main', title: 'Docs for Offlane 1.12.0', body: 'Report.' });
  });

  it('is updated, not opened again, when one is open', async () => {
    const { api, calls } = fakeApi([
      { method: 'GET', path: '/repos/owner/site/pulls', status: 200, data: [{ number: 5 }] },
      { method: 'PATCH', path: '/repos/owner/site/pulls/5', status: 200, data: { number: 5 } },
    ]);
    expect(await upsertPullRequest(api, input)).toEqual({ number: 5, opened: false });
    expect(calls.map((call) => call.method)).toEqual(['GET', 'PATCH']);
  });

  it('names the setting to turn on when Actions may not open one', async () => {
    const { api } = fakeApi([
      { method: 'GET', path: '/repos/owner/site/pulls', status: 200, data: [] },
      {
        method: 'POST',
        path: '/repos/owner/site/pulls',
        status: 403,
        data: { message: 'GitHub Actions is not permitted to create or approve pull requests.' },
      },
    ]);
    await expect(upsertPullRequest(api, input)).rejects.toThrow(PR_SETTING);
    expect(PR_SETTING).not.toContain('\n');
  });
});

describe('the screenshots', () => {
  it('are started on the release branch for the version', async () => {
    const { api, calls } = fakeApi([{ method: 'POST', path: '/repos/owner/site/actions/workflows/shots.yml/dispatches', status: 204, data: null }]);
    await startShots(api, { repo: 'owner/site', version: '1.12.0' });
    expect(calls[0].body).toEqual({ ref: BRANCH, inputs: { version: '1.12.0', branch: BRANCH } });
  });
});

describe('finding the release, as the workflow does', () => {
  it('writes the version and whether a pull request is open to the step’s outputs', async () => {
    const root = mkdtempSync(join(tmpdir(), 'release-'));
    mkdirSync(join(root, 'content'));
    writeFileSync(join(root, 'content/features.json'), JSON.stringify({ v: 1, core: '1.47.0', app: '1.11.0', features: [] }));
    const out = join(root, 'output');
    writeFileSync(out, '');
    const { api } = fakeApi([
      { method: 'GET', path: '/repos/vkhq/offlane-app/releases', status: 200, data: [{ tag_name: 'v1.12.0' }, { tag_name: 'v1.11.0' }] },
      { method: 'GET', path: '/repos/owner/site/pulls', status: 200, data: [] },
    ]);
    const env = { GITHUB_REPOSITORY: 'owner/site', GITHUB_OUTPUT: out };
    expect(await main(['find', '--version', ''], { root, env, api })).toBe(0);
    expect(readFileSync(out, 'utf8')).toBe('version=1.12.0\nreuse=false\n');
  });
});

describe('finding the release without npm', () => {
  // The workflow's find job has no npm ci, so release.mjs find must run in a
  // copy of the repository with no node_modules anywhere above it. GitHub is
  // played by a fetch put in place before the script starts.
  it('runs release.mjs find in a copy of the repository with no packages', () => {
    const repo = fileURLToPath(new URL('../../', import.meta.url));
    const root = mkdtempSync(join(tmpdir(), 'release-find-'));
    for (const folder of ['scripts', 'lib']) {
      cpSync(join(repo, folder), join(root, folder), { recursive: true, filter: (path) => !/[\\/]node_modules([\\/]|$)/.test(path) });
    }
    cpSync(join(repo, 'content/features.json'), join(root, 'content/features.json'));
    expect(existsSync(join(root, 'node_modules'))).toBe(false);
    const docs = JSON.parse(readFileSync(join(root, 'content/features.json'), 'utf8')).app;
    writeFileSync(
      join(root, 'github.mjs'),
      `globalThis.fetch = async (url) => {
        const { pathname } = new URL(url);
        const data = pathname.endsWith('/releases') ? [{ tag_name: 'v${docs}' }] : pathname.endsWith('/pulls') ? [] : null;
        return new Response(JSON.stringify(data ?? { message: 'Not Found' }), { status: data === null ? 404 : 200 });
      };\n`,
    );
    const out = join(root, 'output');
    writeFileSync(out, '');
    const run = spawnSync(process.execPath, ['--import', './github.mjs', 'scripts/docs/release.mjs', 'find', '--version', ''], {
      cwd: root,
      encoding: 'utf8',
      env: { PATH: process.env.PATH, GITHUB_REPOSITORY: 'owner/site', GITHUB_OUTPUT: out },
    });
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
    expect(run.stdout).toContain('no release is newer');
    expect(readFileSync(out, 'utf8')).toBe('version=\nreuse=false\n');
  });
});
