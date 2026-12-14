// Takes the docs' screenshots from the released app, on a Mac. It starts the
// app once, gets past its first screens, installs toolkits when a shot
// needs one, and then takes each shot in shots/: runs its steps, waits for
// the window to stop changing, refuses a picture that shows something it
// shouldn't, and keeps it as public/shots/<id>.<hash>.webp, listed in
// content/shots.json, unless it looks the same as the one already kept.
// A shot that fails is listed at the end, and the rest go on.
//
//   node scripts/shots/run.ts [--ids clipboard-history,compress-video*] [--app 1.10.0] [--report dir] [--debug]
//
// See shots/README.md for writing a shot. The workflow in
// .github/workflows/shots.yml installs the app and runs this.

import { execFile, spawn } from 'node:child_process';
import { appendFileSync, chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { App, sleep, words, type Which } from './app.ts';
import { findHidden, mentionsHidden, redact, type Hidden } from './hidden.ts';
import type { Inspection } from './page.ts';
import { capture, contactSheet, difference, frame, sizeInPoints, toWebp } from './picture.ts';
import { Store } from './store.ts';
import type { Helpers, Shot } from './types.ts';

const run = promisify(execFile);
const ROOT = join(import.meta.dirname, '../..');

/** Where the sample files are put for the app to open: outside the home folder, whose name has the runner's user name in it. */
const SAMPLES = '/Users/Shared/Examples';

const { values: args } = parseArgs({
  options: {
    ids: { type: 'string', default: '' },
    app: { type: 'string', default: '' },
    report: { type: 'string', default: join(tmpdir(), 'shots-report') },
    debug: { type: 'boolean', default: false },
    // Minutes after which no more shots are started, so that a run with a
    // time limit still writes what it took; 0 for none.
    minutes: { type: 'string', default: '0' },
  },
});

interface Feature {
  id: string;
  kind: string;
  name: string;
  needs?: string[];
}
const features = JSON.parse(readFileSync(join(ROOT, 'content/features.json'), 'utf8')) as { app: string; core: string; features: Feature[] };
const featureById = new Map(features.features.map((feature) => [feature.id, feature]));
const APP_VERSION = args.app || features.app;

const started = Date.now();
const elapsed = () => `${((Date.now() - started) / 1000).toFixed(0)} s`;
const log = (...parts: unknown[]) => console.log(`[${elapsed()}]`, ...parts);

const REPORT = args.report;
const DEBUG = join(REPORT, 'debug');
mkdirSync(DEBUG, { recursive: true });

/** Words on a screen the app shows only the first time it starts. */
const FIRST_RUN = /Choose Your Toolkits|Share Anonymous Usage Data|Welcome to Offlane/i;
/** Words on a page asking for a toolkit that isn't installed. */
const NEEDS_INSTALL = /Install First|Download and Install/i;

// ---------------------------------------------------------------------------
// Shots

// Lower case words joined by hyphens; a tool's shots start with its feature
// id's kind, as in tool:compress-video and tool:compress-video-result.
const ID = /^(?:tool:)?[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A shot's id as part of a file's name, with - for the colon, which some places refuse. */
export const fileName = (id: string) => id.replace(/:/g, '-');

async function loadShots(): Promise<Shot[]> {
  const folder = join(ROOT, 'shots');
  const shots: Shot[] = [];
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.ts')).sort()) {
    const loaded = (await import(pathToFileURL(join(folder, file)).href)) as { default: Shot | Shot[] };
    shots.push(...([] as Shot[]).concat(loaded.default));
  }
  const seen = new Set<string>();
  for (const shot of shots) {
    if (!ID.test(shot.id)) throw new Error(`"${shot.id}" isn't a shot id: use lower case words joined by hyphens, after tool: for a tool`);
    if (seen.has(shot.id)) throw new Error(`two shots are called ${shot.id}`);
    seen.add(shot.id);
  }
  return shots.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id.localeCompare(b.id));
}

/**
 * The ids pages show with <Shot id="...">. Only their pictures are kept,
 * as the docs' check refuses a picture no page shows; the others are put
 * in the report, to be looked at.
 */
function shownIds(): Set<string> {
  const ids = new Set<string>();
  const walk = (folder: string) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith('.mdx')) {
        for (const match of readFileSync(path, 'utf8').matchAll(/<Shot\s[^>]*?\bid="([^"]+)"/g)) ids.add(match[1]);
      }
    }
  };
  walk(join(ROOT, 'content/docs'));
  return ids;
}

/** The shots asked for: all, or those whose ids match the list (where * matches anything). */
function select(shots: Shot[], list: string): Shot[] {
  const wanted = list
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((pattern) => new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`));
  return wanted.length === 0 ? shots : shots.filter((shot) => wanted.some((pattern) => pattern.test(shot.id)));
}

/** Whether a shot is of a tool that is off until turned on. */
function ofHiddenTool(shot: Shot, hidden: Hidden): boolean {
  const plain = shot.id.replace(/^tool:/, '');
  return [...hidden.ids].some((id) => plain === id || plain.startsWith(`${id}-`));
}

// ---------------------------------------------------------------------------
// Getting the app ready

async function prepareSamples(): Promise<void> {
  mkdirSync(SAMPLES, { recursive: true });
  const folder = join(ROOT, 'shots/samples');
  for (const name of readdirSync(folder)) copyFileSync(join(folder, name), join(SAMPLES, name));
  // A second copy in the home folder, which the launcher's file search
  // lists when it is allowed only the home folder; not in Documents, which
  // macOS would ask about.
  const inHome = join(homedir(), 'Examples');
  mkdirSync(join(inHome, 'Invoices'), { recursive: true });
  for (const name of readdirSync(folder)) copyFileSync(join(folder, name), join(inHome, name));
  copyFileSync(join(folder, 'Invoice 1042.pdf'), join(inHome, 'Invoices', 'Invoice 1041.pdf'));
  // On GitHub's Macs the checkout is in the home folder too, and its copy
  // would be listed beside these, with the path it was checked out at; it
  // is closed to reading once copied. Never on a Mac of your own.
  if (process.env.GITHUB_ACTIONS === 'true') chmodSync(folder, 0o000);
  // A spoken clip, in macOS's own voice, which only a Mac can make.
  await run('say', [
    '-o',
    join(SAMPLES, 'Voice memo.m4a'),
    '--file-format=m4af',
    '--data-format=aac',
    'Reminder for Thursday. Bring the seed trays to the garden at ten, and ask about the new timber for the raised beds. The watering rota goes up on the noticeboard next week.',
  ]);
}

const app = new App();

/**
 * Presses through the screens shown when the app first starts, until none
 * has been seen for a few looks; once it has started, one look is enough.
 */
async function pastFirstScreens(looks = 3): Promise<void> {
  const end = Date.now() + 40_000;
  let quiet = 0;
  while (Date.now() < end && quiet < looks) {
    const { text } = await app.inspect('main');
    if (/Choose Your Toolkits/i.test(text)) {
      await app.act('main', { do: 'press', words: words('Continue') });
      quiet = 0;
    } else if (/Share Anonymous Usage Data/i.test(text)) {
      await app.act('main', { do: 'press', words: words('Not Now') });
      quiet = 0;
    } else quiet++;
    await sleep(1500);
  }
}

async function startApp(first: (() => Promise<void>) | null = null): Promise<void> {
  await app.start(join(REPORT, 'app.log'));
  await sleep(3000);
  await first?.();
  await pastFirstScreens();
  // The real screen, with the main window on it, for checking the frame
  // drawn round the main window's pictures against the one macOS draws.
  if (args.debug) await run('screencapture', ['-x', join(DEBUG, '_screen.png')]).catch(() => undefined);
}

const installed = new Set<string>();

/** Installs a toolkit, once, through a tool that needs it. */
/** Toolkits that couldn't be installed, and why, so that each is tried once a run. */
const notInstalled = new Map<string, string>();

async function install(toolkit: string, helpers: Helpers): Promise<void> {
  if (installed.has(toolkit)) return;
  const earlier = notInstalled.get(toolkit);
  if (earlier) throw new Error(earlier);
  log(`installing the ${toolkit} toolkit`);
  // Settings › Toolkits lists each toolkit with an Install button while it
  // isn't there, and Try Again when its download failed. A tool's page is
  // no guide, as some tools that use a toolkit open without it.
  const notThere = /^(Install|Try Again)$/m;
  const failed = /^Try Again$/m;
  await helpers.openSettings('toolkits');
  await helpers.waitFor(/Toolkits are the programs/);
  for (let attempt = 1; attempt <= 3 && (await helpers.shows(notThere)); attempt++) {
    await helpers.press(/^(Install|Try Again)$/);
    await sleep(1500);
    if (await helpers.shows('Download and Install')) await helpers.press('Download and Install');
    // Done, or failed again: either way the button stops saying Install.
    await helpers.waitGone(/^Install$/m, { timeout: 10 * 60_000 }).catch(() => undefined);
    await sleep(2000);
    if (!(await helpers.shows(failed))) break;
    log(`the ${toolkit} toolkit's download failed (try ${attempt} of 3)`);
    await sleep(attempt * 10_000);
  }
  // Settings afresh, to see that it says so once loaded again.
  await reset();
  await helpers.openSettings('toolkits');
  await helpers.waitFor(/Toolkits are the programs/);
  await sleep(1500);
  if (await helpers.shows(notThere)) {
    const why = `the ${toolkit} toolkit couldn't be installed: its download failed`;
    notInstalled.set(toolkit, why);
    await reset();
    throw new Error(why);
  }
  installed.add(toolkit);
  // The shot itself starts from Home, as every shot does.
  await reset();
  log(`the ${toolkit} toolkit is installed`);
}

// ---------------------------------------------------------------------------
// Each shot

interface Result {
  id: string;
  status: 'new' | 'changed' | 'same' | 'unshown' | 'failed' | 'skipped';
  reason?: string;
  seconds: number;
  picture?: Buffer;
}

/** The helpers a shot's steps are given, acting on whichever window was last opened. */
function helpersFor(shot: Shot): Helpers {
  let current: Which = shot.window === 'launcher' ? 'launcher' : 'main';
  const until = async (what: () => Promise<boolean>, timeout: number, failure: string) => {
    const end = Date.now() + timeout;
    for (;;) {
      if (await what().catch(() => false)) return;
      if (Date.now() > end) throw new Error(failure);
      await sleep(400);
    }
  };
  const describe = (value: string | RegExp) => (typeof value === 'string' ? `"${value}"` : String(value));
  const skipWalkthrough = async () => {
    // The launcher shows a walkthrough the first time it opens.
    if (await helpers.shows(/^Skip$/m)) await app.act('launcher', { do: 'press', words: words('Skip') });
  };
  const helpers: Helpers = {
    async openTool(tool, files = []) {
      const query = files.map((name) => `file=${encodeURIComponent(join(SAMPLES, name))}`).join('&');
      await app.open(`offlane://${tool}${query ? `?${query}` : ''}`);
      current = 'main';
      // With files, the page shows the first one's name, which Home never
      // does; without, its heading is the tool's name, which Home also
      // lists among the tools, so the heading itself is looked for.
      const name = featureById.get(`tool:${tool}`)?.name ?? tool;
      if (files.length > 0) await helpers.waitFor(files[0], { timeout: 20_000 });
      else {
        await until(
          () => app.page('main').then((page) => page.evaluate((words) => [...document.querySelectorAll('h1, h2')].some((heading) => heading.textContent?.trim() === words), name)),
          20_000,
          `the page of ${name} wasn't shown`,
        );
      }
      await sleep(1500);
    },
    async openSettings(group) {
      await app.open(`offlane://settings/${group}`);
      current = 'main';
      await sleep(2500);
    },
    async openLink(link) {
      await app.open(link);
      current = link.startsWith('offlane://run/') ? 'launcher' : 'main';
      await sleep(2500);
    },
    async openLauncher() {
      // Shown already, it is hidden first, so that it opens at its start
      // rather than in whatever view it was left.
      const shown = await (await app.page('launcher')).evaluate(() => document.visibilityState === 'visible', null).catch(() => false);
      if (shown) {
        await app.keys('launcher', 'Escape');
        await sleep(400);
        await app.keys('launcher', 'Escape');
        await sleep(600);
      }
      await app.openLauncher();
      current = 'launcher';
      await sleep(1500);
      await skipWalkthrough();
      // It opens empty, whatever was typed in it last.
      if ((await app.act('launcher', { do: 'focus', words: null })) === true) await app.insertText('launcher', '');
    },
    async run(id) {
      const item = id.includes(':') ? id : featureById.has(`tool:${id}`) ? `tool:${id}` : `command:${id}`;
      if (item.startsWith('tool:')) return helpers.openTool(item.slice('tool:'.length));
      // A command is run as a person runs it: by typing its name in the
      // launcher and choosing it. Links don't reach every command.
      const name = featureById.get(item)?.name;
      if (!name) throw new Error(`${item} isn't in content/features.json`);
      await helpers.openLauncher();
      await helpers.type(name);
      // Its row is the one whose first line is its name: the first result
      // for the words may be something else, such as a setting.
      const page = await app.page('launcher');
      await until(
        () =>
          page.evaluate((title) => {
            const row = [...document.querySelectorAll('[role=option]')].find((option) => (option as HTMLElement).innerText.split('\n')[0].trim() === title);
            if (!row) return false;
            row.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
            (row as HTMLElement).click();
            return true;
          }, name),
        10_000,
        `${name} wasn't listed in the launcher`,
      );
      await sleep(500);
      // A click chooses the row, and Return runs what is chosen.
      await app.keys('launcher', 'Enter');
      await sleep(1500);
      await skipWalkthrough();
    },
    async press(value, options = {}) {
      await until(async () => (await app.act(current, { do: 'press', words: words(value) })) === true, options.timeout ?? 10_000, `there was nothing to press called ${describe(value)}`);
      await sleep(500);
    },
    async turn(value, on) {
      await until(async () => (await app.act(current, { do: 'turn', words: words(value), on })) === true, 10_000, `there was no switch for ${describe(value)}`);
      await sleep(500);
    },
    async type(text, field) {
      const target = field === undefined ? null : words(field);
      await until(async () => (await app.act(current, { do: 'focus', words: target })) === true, 10_000, `there was no field ${field === undefined ? 'to type in' : describe(field)}`);
      await app.insertText(current, text);
      await sleep(800);
    },
    async keys(combo) {
      await app.keys(current, combo);
      await sleep(500);
    },
    async scrollTo(value) {
      await until(async () => (await app.act(current, { do: 'reveal', words: words(value) })) === true, 10_000, `there was nothing called ${describe(value)} to scroll to`);
      await sleep(700);
    },
    async waitFor(value, options = {}) {
      await until(() => helpers.shows(value), options.timeout ?? 15_000, `${describe(value)} wasn't shown`);
    },
    async waitGone(value, options = {}) {
      await until(async () => !(await helpers.shows(value)), options.timeout ?? 15_000, `${describe(value)} was still shown`);
    },
    wait: sleep,
    async shows(value) {
      return (await app.act(current, { do: 'shows', words: words(value) })) === true;
    },
    async copy(what) {
      if ('text' in what) {
        await new Promise<void>((resolve, reject) => {
          const child = spawn('pbcopy');
          child.on('error', reject);
          child.on('close', () => resolve());
          child.stdin.end(what.text);
        });
      } else {
        const kind = what.picture.endsWith('.png') ? 'PNG' : 'JPEG';
        await run('osascript', ['-e', `set the clipboard to (read (POSIX file "${join(SAMPLES, what.picture)}") as ${kind} picture)`]);
      }
      await sleep(1200);
    },
    sample: (name) => join(SAMPLES, name),
  };
  return helpers;
}

/** Hides the launcher and loads the main window afresh at Home, with no tabs open. */
async function reset(): Promise<void> {
  const launcherShown = await (await app.page('launcher')).evaluate(() => document.visibilityState === 'visible', null).catch(() => false);
  if (launcherShown) {
    // What was typed is cleared first, since the launcher may keep it.
    if ((await app.act('launcher', { do: 'focus', words: null })) === true) await app.insertText('launcher', '');
    await app.keys('launcher', 'Escape');
    await sleep(400);
    await app.keys('launcher', 'Escape');
    await sleep(600);
  }
  await app.home();
  // A page that has lost everything it showed is loaded again, so that one
  // shot going wrong doesn't spoil the rest.
  if ((await app.inspect('main')).empty) {
    log('the main window was empty, so it was loaded again');
    await app.reload('main');
  }
  await pastFirstScreens(1);
}

/** Waits for a window to stop changing, and for anything loading in it to finish. */
async function settle(which: Which, shot: Shot): Promise<void> {
  const page = await app.page(which);
  const end = Date.now() + 30_000;
  let last: Buffer | null = null;
  while (Date.now() < end) {
    const { busy } = await app.inspect(which);
    if (busy.length > 0 && !shot.allow?.includes('busy')) {
      await sleep(800);
      continue;
    }
    const { data } = await page.send<{ data: string }>('Page.captureScreenshot', { format: 'jpeg', quality: 60 });
    const picture = Buffer.from(data, 'base64');
    if (last && (await difference(last, picture)) < 0.001) return;
    last = picture;
    await sleep(600);
  }
}

/** Why a picture can't be kept, if there is a reason. */
function refusal(inspection: Inspection, shot: Shot, hidden: Hidden): string | null {
  const { text } = inspection;
  if (mentionsHidden(text, hidden)) return 'it shows a tool that is off until turned on';
  // By a dialog's title, its first line, since Settings mentions the same words.
  if (inspection.dialogs.some((dialog) => FIRST_RUN.test(dialog.trim().split('\n')[0])) && !shot.start) return 'it shows a first-run screen';
  const home = homedir();
  const user = userInfo().username;
  if (text.includes(home) || new RegExp(`\\b${user}\\b`, 'i').test(text)) {
    return "it shows the runner's user name or home folder";
  }
  if (inspection.errors.length > 0 && !shot.allow?.includes('error')) return `it shows an error: ${inspection.errors.slice(0, 2).join(' / ')}`;
  if (inspection.busy.length > 0 && !shot.allow?.includes('busy')) return `it shows something still loading: ${inspection.busy.slice(0, 3).join(', ')}`;
  if (NEEDS_INSTALL.test(text) && !shot.allow?.includes('install')) return 'it asks for a toolkit to be installed';
  return null;
}

/** Saves what a shot looked like, for finding out why it failed. */
async function saveDebug(id: string, png: Buffer | null, inspection: Inspection | null, hidden: Hidden): Promise<void> {
  if (!args.debug) return;
  if (inspection) {
    const lines = [`busy: ${inspection.busy.join(', ') || 'nothing'}`, `errors: ${inspection.errors.join(' / ') || 'none'}`, '', inspection.text];
    writeFileSync(join(DEBUG, `${fileName(id)}.txt`), redact(lines.join('\n'), hidden));
  }
  // A picture showing a tool that is off until turned on isn't kept even here.
  if (png && !(inspection && mentionsHidden(inspection.text, hidden))) {
    await sharp(png).resize({ width: 1024 }).jpeg({ quality: 70 }).toFile(join(DEBUG, `${fileName(id)}.jpg`));
  }
}

async function screenPicture(): Promise<Buffer> {
  const file = join(REPORT, 'screen.png');
  await run('screencapture', ['-x', file]);
  // The runner's screen has one pixel to the point; the docs' pictures two.
  const { width = 0 } = await sharp(file).metadata();
  return sharp(file).resize({ width: width * 2, kernel: 'lanczos3' }).png().toBuffer();
}

async function take(shot: Shot, store: Store, hidden: Hidden, shown: Set<string>): Promise<Result> {
  const began = Date.now();
  const seconds = () => Math.round((Date.now() - began) / 1000);
  const helpers = helpersFor(shot);
  let png: Buffer | null = null;
  let inspection: Inspection | null = null;
  try {
    for (const name of shot.files ?? []) {
      if (!existsSync(join(SAMPLES, name))) throw new Error(`there is no sample called ${name}`);
    }
    for (const toolkit of shot.needs ?? []) await install(toolkit, helpers);
    if (shot.steps) await shot.steps(helpers);
    else if (shot.window === 'launcher') await helpers.openLauncher();

    if (shot.window === 'screen') {
      await sleep(1500);
      png = await screenPicture();
    } else {
      const which = shot.window;
      await settle(which, shot);
      inspection = await app.inspect(which);
      const page = await app.page(which);
      let clip;
      if (shot.crop) {
        const rect = await app.act(which, { do: 'rect', selector: shot.crop });
        if (!rect || typeof rect !== 'object' || !('x' in rect)) throw new Error(`nothing matches ${shot.crop}`);
        clip = rect;
      }
      png = await capture(page, { opaque: which === 'launcher', clip });
      const why = refusal(inspection, shot, hidden);
      if (why) throw new Error(`refused, as ${why}`);
    }

    // A picture that is nearly one colour all over shows nothing yet.
    const { channels } = await sharp(png).stats();
    if (channels.slice(0, 3).every((channel) => channel.stdev < 4)) throw new Error('refused, as it is nearly empty');

    const framed = shot.window === 'screen' || shot.crop ? png : await frame(png, shot.window);
    if (!shown.has(shot.id)) {
      const webp = await toWebp(framed);
      mkdirSync(join(REPORT, 'unshown'), { recursive: true });
      writeFileSync(join(REPORT, 'unshown', `${fileName(shot.id)}.webp`), webp);
      await saveDebug(shot.id, png, inspection, hidden);
      return { id: shot.id, status: 'unshown', reason: 'no page shows it yet, so it is in the report only', seconds: seconds(), picture: webp };
    }
    const kept = store.current(shot.id);
    if (kept && (await difference(framed, kept)) <= (shot.threshold ?? 0.004)) {
      await saveDebug(shot.id, png, inspection, hidden);
      return { id: shot.id, status: 'same', seconds: seconds(), picture: kept };
    }
    const webp = await toWebp(framed);
    store.put(shot.id, webp, await sizeInPoints(framed), APP_VERSION);
    await saveDebug(shot.id, png, inspection, hidden);
    return { id: shot.id, status: kept ? 'changed' : 'new', seconds: seconds(), picture: webp };
  } catch (error) {
    if (!png && shot.window !== 'screen') {
      const which = shot.window;
      png = await app.page(which).then((page) => capture(page, { opaque: which === 'launcher' })).catch(() => null);
      inspection = await app.inspect(which).catch(() => null);
    }
    await saveDebug(shot.id, png, inspection, hidden);
    return { id: shot.id, status: 'failed', reason: redact((error as Error).message, hidden), seconds: seconds() };
  }
}

/** Fails a promise that takes longer than the time given. */
function within<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  return Promise.race([promise, new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`${what} took longer than ${ms / 60_000} minutes`)), ms))]);
}

// ---------------------------------------------------------------------------
// The report

async function report(results: Result[], store: Store): Promise<void> {
  const kept = results.filter((result) => result.picture);
  const sheet = await contactSheet(kept.map(({ id, picture }) => ({ id, picture: picture! })));
  if (sheet) writeFileSync(join(REPORT, 'contact-sheet.jpg'), sheet);
  writeFileSync(join(REPORT, 'changes.json'), `${JSON.stringify(store.changes, null, 2)}\n`);
  writeFileSync(
    join(REPORT, 'results.json'),
    `${JSON.stringify(results.map(({ picture, ...rest }) => ({ ...rest, file: picture ? store.entries[rest.id]?.file : undefined })), null, 2)}\n`,
  );
  const count = (status: Result['status']) => results.filter((result) => result.status === status).length;
  const failed = results.filter((result) => result.status === 'failed' || result.status === 'skipped');
  const lines = [
    `Offlane ${APP_VERSION}: ${results.length} shot(s) in ${elapsed()}. ${count('new')} new, ${count('changed')} changed, ${count('same')} unchanged, ${count('unshown')} shown on no page yet, ${count('failed')} failed, ${count('skipped')} skipped.`,
    '',
    ...(failed.length > 0 ? ['| Shot | Why it has no picture |', '| --- | --- |', ...failed.map((result) => `| ${result.id} | ${result.reason?.replace(/\|/g, '\\|') ?? ''} |`)] : ['Every shot asked for has a picture.']),
  ];
  writeFileSync(join(REPORT, 'failures.md'), `${lines.join('\n')}\n`);
  const size = Object.values(store.entries).reduce((sum, entry) => {
    const path = join(ROOT, 'public/shots', entry.file);
    return sum + (existsSync(path) ? readFileSync(path).length : 0);
  }, 0);
  log(lines[0], `All kept pictures come to ${(size / 1024 / 1024).toFixed(2)} MB.`);
}

async function main(): Promise<void> {
  const all = await loadShots();
  const chosen = select(all, args.ids ?? '');
  log(`${chosen.length} of ${all.length} shot(s) asked for, on Offlane ${APP_VERSION}`);

  const hidden = await findHidden(features.core);
  log(hidden.found);
  const toolIds = features.features.filter((feature) => feature.kind === 'tool').map((feature) => feature.id.slice('tool:'.length));
  log(`${toolIds.filter((id) => hidden.ids.has(id)).length} tool(s) in content/features.json are off until turned on`);

  const store = new Store(ROOT);
  mkdirSync(join(ROOT, 'public/shots'), { recursive: true });
  const shown = shownIds();
  await prepareSamples();
  // Errors thrown in the app's pages, kept with the report, since a page
  // that throws can go blank and spoil every shot after it.
  if (args.debug) {
    app.watch(async (which, page) => {
      page.on('Runtime.exceptionThrown', (params) => {
        const { exceptionDetails } = params as { exceptionDetails: { text: string; exception?: { description?: string } } };
        const said = (exceptionDetails.exception?.description ?? exceptionDetails.text).split('\n').slice(0, 6).join('\n');
        appendFileSync(join(REPORT, 'page-errors.txt'), redact(`[${elapsed()}] ${which}: ${said}\n`, hidden));
      });
      await page.send('Runtime.enable', {});
    });
  }
  const results: Result[] = [];
  const record = (result: Result) => {
    results.push(result);
    log(result.status === 'failed' || result.status === 'skipped' ? `✗ ${result.id}: ${result.reason}` : `✓ ${result.id} (${result.status}, ${result.seconds} s)`);
  };
  // Shots of the first screens are taken as the app first starts.
  await startApp(async () => {
    for (const shot of chosen.filter((each) => each.start)) {
      if (shot.skip) {
        results.push({ id: shot.id, status: 'skipped', reason: shot.skip, seconds: 0 });
        continue;
      }
      await sleep(3000);
      record(await within(take(shot, store, hidden, shown), 3 * 60_000, shot.id).catch((error: Error): Result => ({ id: shot.id, status: 'failed', reason: error.message, seconds: 180 })));
    }
  });
  log('the app has started');
  // The launcher lists the Mac's files the first time it opens, and shows
  // that it is doing so; that is waited for once here, not in every shot.
  try {
    const warm = helpersFor({ id: 'launcher', window: 'launcher' });
    await warm.openLauncher();
    await warm.waitGone(/^Preparing Offlane/m, { timeout: 8 * 60_000 });
    log('the launcher has listed the files');
  } catch (error) {
    log(`the launcher was still listing files: ${(error as Error).message}`);
  }

  let left = 0;
  const deadline = Number(args.minutes) > 0 ? started + Number(args.minutes) * 60_000 : Infinity;
  // The pictures pages show come first, so that a run out of time has
  // spent it on them.
  const rest = chosen.filter((each) => !each.start).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || Number(!shown.has(a.id)) - Number(!shown.has(b.id)));
  for (const shot of rest) {
    if (Date.now() > deadline) {
      results.push({ id: shot.id, status: 'skipped', reason: `not reached: the run stops starting shots after ${args.minutes} minutes`, seconds: 0 });
      continue;
    }
    if (ofHiddenTool(shot, hidden)) {
      // Left out without its id, which would name the tool.
      left++;
      continue;
    }
    if (shot.skip) {
      results.push({ id: shot.id, status: 'skipped', reason: shot.skip, seconds: 0 });
      continue;
    }
    if (!app.running) {
      log('the app had stopped, so it is started again');
      await app.quit();
      await startApp();
    }
    await reset().catch((error: Error) => log(`couldn't tidy up before ${shot.id}: ${error.message}`));
    record(
      await within(take(shot, store, hidden, shown), 8 * 60_000, shot.id).catch(
        (error: Error): Result => ({ id: shot.id, status: 'failed', reason: error.message, seconds: 480 }),
      ),
    );
    store.save();
  }
  if (left > 0) log(`${left} shot(s) left out, as their tool is off until turned on`);

  // A picture no page shows any more is taken out, as the docs' check
  // would refuse it.
  for (const id of Object.keys(store.entries)) if (!shown.has(id)) store.drop(id);
  store.save();
  await report(results, store);
  await app.quit();
}

try {
  await main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
  await app.quit();
} finally {
  // The checkout's samples are opened again, as they were.
  if (process.env.GITHUB_ACTIONS === 'true') chmodSync(join(ROOT, 'shots/samples'), 0o755);
}
