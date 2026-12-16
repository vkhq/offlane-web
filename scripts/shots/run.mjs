#!/usr/bin/env node
// Takes the docs' screenshots from the installed app, on a Mac.
//
//   node scripts/shots/run.mjs [--only id,id…] [--out folder]
//
// It runs the recipes in shots/ (all of them, or those named, or else those
// listed in shots/only.txt, one a line), one after the
// other in one start of the app, and keeps each picture as
// public/shots/<id>.<hash>.webp, listed in content/shots.json. A picture
// that looks the same as the one already kept is left alone, so a run with
// nothing new in the app changes nothing. A shot that fails is tried twice,
// then listed at the end, and the run goes on to the next one.
//
// shots.yml runs this on GitHub's Macs; see shots/README.md.

import { execFile } from 'node:child_process';
import { cp, readFile, readdir, rm, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { homedir, userInfo, tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs, promisify } from 'node:util';
import {
  FIRST_RUN_WORDS,
  answerOpenDialog,
  closeTabs,
  copyPicture,
  copyText,
  hasButton,
  hasWords,
  openLauncherFromMenu,
  openLink,
  passFirstStart,
  press,
  setMainBounds,
  startApp,
  visibleText,
  waitForWords,
} from './app.mjs';
import { hiddenTools, removePrograms } from './hidden.mjs';
import { layOutMediaToolkit, makeTalk, mediaPointer } from './toolkit.mjs';
import { readyPrivacy } from './usage.mjs';
import { allowAccessibility } from './access.mjs';
import { SCALE, contactSheet, difference, fileName, frameLauncher, frameMain, toWebp } from './picture.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const RECIPES = path.join(ROOT, 'shots');
const SAMPLES_SOURCE = path.join(RECIPES, 'samples');
// The samples are opened from a copy in Documents, where a person keeps
// such files, so that what the app shows of their place looks as it would.
const SAMPLES = process.platform === 'darwin' ? path.join(homedir(), 'Documents') : SAMPLES_SOURCE;
const PICTURES = path.join(ROOT, 'public/shots');
const LIST = path.join(ROOT, 'content/shots.json');
const FEATURES = path.join(ROOT, 'content/features.json');
// A second try catches what a slow Mac gets wrong now and then; a shot that
// fails twice fails for a reason a third try won't change, and its waits are
// what made a full run take hours.
const TRIES = 2;
const MAIN_PAGE = 'app://bundle/main_window/';
const runCommand = promisify(execFile);
const DEFAULT_THRESHOLD = 0.003;
/** A sample made on the Mac once the Media toolkit is there (see toolkit.mjs). */
const TALK = 'Harbour talk.mp4';
/**
 * Where a wide shot's window stands, in points: wide enough that a PDF
 * tool's panel of settings stands beside the page rather than over it.
 */
const WIDE = { x: 40, y: 40, width: 1360, height: 800 };

const { values: args } = parseArgs({
  options: {
    only: { type: 'string', default: '' },
    out: { type: 'string', default: path.join(tmpdir(), 'shots-out') },
  },
});

/** @typedef {import('../../shots/types').Shot} Shot */
/** @typedef {{ id: string, status: 'new' | 'changed' | 'unchanged' | 'failed' | 'skipped', reason?: string, bytes?: number, seconds: number }} Outcome */

const started = Date.now();
const features = JSON.parse(await readFile(FEATURES, 'utf8'));
const appVersion = String(features.app);
/** @type {Map<string, string>} tool id → name, for waiting on a tool's page. */
const toolNames = new Map(
  features.features.filter((f) => f.kind === 'tool').map((f) => [f.id.slice('tool:'.length), f.name]),
);
const hidden = await hiddenTools(String(features.core));
const shots = await loadRecipes();
// A push runs every recipe unless shots/only.txt names some, one a line, so
// that a few shots can be worked on without waiting for all of them.
const ONLY_FILE = path.join(RECIPES, 'only.txt');
const onlyList = args.only.trim() || (existsSync(ONLY_FILE) ? (await readFile(ONLY_FILE, 'utf8')).replace(/#.*$/gm, '') : '');
const wanted = onlyList
  .split(/[\s,]+/)
  .map((id) => id.trim())
  .filter(Boolean);
// Those that show what the others did last of all.
const rank = (/** @type {Shot} */ shot) => (shot.last ? 1 : 0);
const chosen = (wanted.length ? shots.filter((shot) => wanted.includes(shot.id)) : shots).sort(
  (a, b) => rank(a) - rank(b),
);
for (const id of wanted) {
  if (!shots.some((shot) => shot.id === id)) console.warn(`No recipe for ${id}.`);
}

await mkdir(args.out, { recursive: true });
await mkdir(PICTURES, { recursive: true });
/** @type {Record<string, { file: string, width: number, height: number, app: string }>} */
const list = existsSync(LIST) ? JSON.parse(await readFile(LIST, 'utf8')) : {};

console.log(`Taking ${chosen.length} of ${shots.length} shots on Offlane ${appVersion}.`);
await prepareSamples();
// The app names a program that turns a hidden tool on wherever it finds one,
// so none is left for it to find.
await removePrograms(hidden);
// Settings › Privacy needs sharing on and events listed before the app
// starts, which only its picture asks for (see usage.mjs).
const privacy =
  process.platform === 'darwin' && chosen.some((shot) => shot.id === 'settings-privacy')
    ? await readyPrivacy(started).then(
        () => null,
        (error) => `Privacy couldn’t be readied: ${error instanceof Error ? error.message : String(error)}`,
      )
    : null;
// Menu Search needs Accessibility, which a person allows in System Settings.
const access =
  process.platform === 'darwin' && chosen.some((shot) => shot.id === 'menu-search')
    ? await allowAccessibility().then(
        () => null,
        (error) => `Accessibility couldn’t be allowed: ${error instanceof Error ? error.message : String(error)}`,
      )
    : null;
let app = await startApp(path.join(args.out, 'app.log'));

/** @type {Outcome[]} */
const outcomes = [];
/** @type {{ id: string, png: Buffer }[]} */
const sheet = [];

// Pictures of a first start's screens are taken as they show, before the
// runner gets past them.
const early = chosen.filter((shot) => shot.firstStart);
let firstStartShown = false;
await passFirstStart(app.main, async () => {
  firstStartShown = true;
  for (const shot of early) await attempt(shot);
});
if (!firstStartShown) {
  for (const shot of early) fail(shot, 'The first start’s screens did not show.', Date.now());
}

/** The toolkits the runner can install, by id, with their names in Settings. */
const TOOLKIT_NAMES = /** @type {Record<string, string>} */ ({ media: 'Media', documents: 'Documents' });

/** @type {Map<string, string | null>} what became of installing each toolkit: null if it went well */
const toolkits = new Map();
// The Media toolkit goes in before the first shot, not only before those
// that need it: the app draws its small pictures of files, on result cards
// and in Images to PDF, with FFmpeg too, and without it leaves grey boxes.
if (chosen.some((shot) => !shot.firstStart)) toolkits.set('media', await installToolkit('media'));
for (const shot of chosen.filter((s) => !s.firstStart)) {
  const begun = Date.now();
  let missing;
  for (const toolkit of shot.needs ?? []) {
    if (!toolkits.has(toolkit)) toolkits.set(toolkit, await installToolkit(toolkit));
    missing ??= toolkits.get(toolkit) ?? undefined;
  }
  if (!missing && shot.files?.includes(TALK) && !existsSync(path.join(SAMPLES, TALK))) {
    await makeTalk(SAMPLES).catch((error) => console.warn(`The talk couldn’t be made: ${error.message}`));
  }
  if (shot.id === 'settings-privacy' && privacy) missing ??= privacy;
  if (shot.id === 'menu-search' && access) missing ??= access;
  if (missing) fail(shot, missing, begun);
  else await attempt(shot);
}

await writeFile(LIST, `${JSON.stringify(sortKeys(list), null, 2)}\n`);
await report();
await app.browser.close().catch(() => {});
app.child.kill();
process.exit(0);

/**
 * Takes a shot, trying three times, and records what came of it.
 * @param {Shot} shot
 */
async function attempt(shot) {
  const begun = Date.now();
  if (hidden.some((tool) => shot.id === `tool:${tool.id}` || shot.id.startsWith(`tool:${tool.id}-`))) {
    outcomes.push({ id: shot.id, status: 'skipped', reason: 'its tool is off until a person turns it on', seconds: 0 });
    return;
  }
  /** @type {string | undefined} */
  let reason;
  for (let tries = 1; tries <= TRIES; tries++) {
    try {
      const png = await take(shot);
      const outcome = await keep(shot, png);
      await mkdir(path.join(args.out, 'taken'), { recursive: true });
      await writeFile(path.join(args.out, 'taken', `${shot.id.replaceAll(':', '-')}.png`), png);
      await saveDom(shot.id, 'taken');
      outcomes.push({ ...outcome, seconds: (Date.now() - begun) / 1000 });
      sheet.push({ id: shot.id, png });
      console.log(`${shot.id}: ${outcome.status}${outcome.bytes ? `, ${Math.round(outcome.bytes / 1024)} KB` : ''}`);
      return;
    } catch (error) {
      reason = error instanceof Error ? error.message : String(error);
      console.warn(`${shot.id}, try ${tries}: ${reason}`);
      await saveDebug(shot.id, tries);
      if (!shot.firstStart) await reset();
    }
  }
  fail(shot, reason ?? 'It failed.', begun);
}

/**
 * @param {Shot} shot
 * @param {string} reason
 * @param {number} begun
 */
function fail(shot, reason, begun) {
  outcomes.push({ id: shot.id, status: 'failed', reason, seconds: (Date.now() - begun) / 1000 });
}

/**
 * Installs a toolkit, once, before the first shot that needs it, after the
 * shots that show it not yet installed: from Settings, as a person would.
 * If the Media toolkit fails that way, it is laid out as the app's
 * installer would (see toolkit.mjs) and the app started again, so it reads
 * it afresh. The Documents toolkit is tried from Settings alone.
 * @param {string} toolkit its id, such as 'media'
 * @returns {Promise<string | null>} why it couldn't be installed, or null
 */
async function installToolkit(toolkit) {
  const name = TOOLKIT_NAMES[toolkit];
  if (!name) return null;
  const fromSettings = await installFromSettings(toolkit);
  if (fromSettings === null) return null;
  if (toolkit !== 'media') return `The ${name} toolkit did not install: ${fromSettings}`;
  console.log(`${fromSettings} It is laid out by hand instead.`);
  try {
    await layOutMediaToolkit((line) => console.log(`  ${line}`));
    await restartApp();
    if (!(await mediaPointer())) throw new Error('current.json is gone after the app started again.');
    return null;
  } catch (error) {
    await saveDebug(`toolkit-${toolkit}`, 2);
    return `The Media toolkit did not install: ${error instanceof Error ? error.message : String(error)}`;
  }
}

/** Quits the app and starts it again, for it to read its toolkits afresh. */
async function restartApp() {
  await app.browser.close().catch(() => {});
  const exited = new Promise((resolve) => app.child.once('exit', resolve));
  app.child.kill('SIGTERM');
  if (!(await Promise.race([exited.then(() => true), sleep(20_000).then(() => false)]))) {
    app.child.kill('SIGKILL');
    await exited;
  }
  // The core can run as a process of its own, which outlives the window's
  // and would keep its failed install's state: it goes too.
  await runCommand('pkill', ['-f', 'Offlane.app/Contents/']).catch(() => {});
  await sleep(3000);
  app = await startApp(path.join(args.out, 'app.log'));
  await passFirstStart(app.main, async () => {});
  await waitForWords(app.main, 'What would you like to do?', { timeout: 60_000 });
  console.log('The app was started again.');
}

/**
 * Installs a toolkit from Settings, as a person would, trying once. The
 * Media toolkit goes in first, so the first Install button left in
 * Settings › Toolkits is that of the one asked for.
 * @param {string} toolkit its id, such as 'media'
 * @returns {Promise<string | null>} why it couldn't, or null
 */
async function installFromSettings(toolkit) {
  const name = TOOLKIT_NAMES[toolkit];
  const begun = Date.now();
  try {
    // Installed is told by the toolkit's own record, not by a button that
    // may simply not have shown yet.
    if (toolkit === 'media' ? await mediaPointer() : await toolkitInstalled(name)) {
      console.log(`The ${name} toolkit is installed already.`);
      return null;
    }
    await reset();
    await openLink('offlane://settings/toolkits');
    await waitForWords(app.main, name);
    const shown = Date.now() + 15_000;
    while (!(await hasButton(app.main, 'Install'))) {
      if (Date.now() > shown) throw new Error('Settings › Toolkits showed no Install button for it.');
      await sleep(1000);
    }
    await press(app.main, 'Install', { exact: true });
    // A build under a licence of its own asks first.
    const asked = Date.now() + 10_000;
    while (Date.now() < asked && !(await hasButton(app.main, 'Download and Install'))) await sleep(500);
    if (await hasButton(app.main, 'Download and Install')) await press(app.main, 'Download and Install', { exact: true });
    // The row's progress is a <progress> element, labelled but without
    // words on the page.
    const busy = () =>
      app.main.evaluate(
        () =>
          [...document.querySelectorAll('progress, [role="progressbar"], .animate-spin')].some((el) => el.getBoundingClientRect().width > 0) ||
          document.body.innerText.includes('Installing'),
      );
    // Done once no Install button and no progress is left. It is tried
    // once: a download that fails is laid out by hand instead.
    const deadline = Date.now() + 20 * 60_000;
    for (;;) {
      await sleep(5000);
      if (
        !(await busy()) &&
        !(await hasButton(app.main, 'Install')) &&
        !(await hasButton(app.main, 'Download and Install')) &&
        !(await hasButton(app.main, 'Try Again'))
      )
        break;
      if (await hasButton(app.main, 'Try Again')) {
        const why = await app.main.evaluate(
          () => document.querySelector('[role="alert"], .text-danger, .text-red-600')?.textContent?.trim() ?? '',
        );
        throw new Error(`Installing it from Settings failed${why ? `: ${why}` : ''}.`);
      }
      if (Date.now() > deadline) throw new Error(`The ${name} toolkit took more than twenty minutes to install.`);
    }
    if (!(await toolkitInstalled(name))) throw new Error('Settings still says it isn’t installed.');
    console.log(`The ${name} toolkit installed in ${Math.round((Date.now() - begun) / 1000)} seconds.`);
    await app.main.keyboard.press('Escape');
    return null;
  } catch (error) {
    await saveDebug(`toolkit-${toolkit}`, 1);
    return error instanceof Error ? error.message : String(error);
  }
}

/**
 * Whether Settings lists a toolkit as installed, read from the versions it
 * shows. Only read, never taken as a picture.
 * @param {string} name its name in Settings, such as 'Media'
 */
async function toolkitInstalled(name) {
  const row = `${name} Toolkit`;
  await openLink('offlane://settings/updates');
  await waitForWords(app.main, row);
  const text = await visibleText(app.main);
  // What Updates says of it, version and all, for the run's log.
  const said = text.slice(text.indexOf(row), text.indexOf(row) + 160).replace(/\s+/g, ' ');
  console.log(`Settings › Updates says: ${said}`);
  return !new RegExp(`${row}\\s*\\n\\s*Not installed`).test(text);
}

/**
 * Copies the samples to where they are opened from, and makes those that
 * are made on the Mac: HEIC photos, a folder of invoices, and a spoken clip
 * in macOS's own voice.
 */
async function prepareSamples() {
  if (SAMPLES !== SAMPLES_SOURCE) {
    await cp(SAMPLES_SOURCE, SAMPLES, { recursive: true });
    // On GitHub's Mac the checkout is thrown away after the run. Its own
    // copy of the samples goes now, so that finding files by name lists
    // each sample once, in Documents.
    if (process.env.GITHUB_ACTIONS === 'true') await rm(SAMPLES_SOURCE, { recursive: true, force: true });
    // A folder of earlier invoices, for finding files by name.
    const invoices = path.join(SAMPLES, 'Invoices');
    await mkdir(invoices, { recursive: true });
    for (const number of ['0139', '0140', '0141']) {
      await cp(path.join(SAMPLES, 'Invoice 0142.pdf'), path.join(invoices, `Invoice ${number}.pdf`));
    }
    // Photos as an iPhone names and saves them.
    const photos = ['Harbour morning.jpg', 'Hills at dusk.jpg', 'Desk.jpg', 'Blue mug.jpg'];
    for (const [i, photo] of photos.entries()) {
      const heic = path.join(SAMPLES, `IMG_${2041 + i}.HEIC`);
      if (!existsSync(heic)) await runCommand('sips', ['-s', 'format', 'heic', path.join(SAMPLES, photo), '--out', heic]);
    }
  }
  const memo = path.join(SAMPLES, 'Voice memo.m4a');
  if (process.platform === 'darwin' && !existsSync(memo)) {
    const words =
      'Hello, it’s me. A quick note before I forget. The ferry leaves at ten past nine tomorrow, ' +
      'so let’s meet by the harbour office at quarter to. Bring a coat: it’s meant to be windy on the water. ' +
      'I’ll pick up the tickets on the way. See you then.';
    await runCommand('say', ['-o', memo, '--data-format=aac', words]);
  }
}

/** Every recipe in shots/, each file's default export being one or several. */
async function loadRecipes() {
  /** @type {Shot[]} */
  const found = [];
  const files = (await readdir(RECIPES, { recursive: true }))
    .filter((name) => name.endsWith('.ts') && !name.startsWith('samples') && !path.basename(name).startsWith('_'))
    .filter((name) => name !== 'types.ts')
    .sort();
  for (const name of files) {
    const loaded = await import(pathToFileURL(path.join(RECIPES, name)).href);
    const value = loaded.default;
    for (const shot of Array.isArray(value) ? value : [value]) {
      if (!shot || typeof shot.id !== 'string' || typeof shot.steps !== 'function') {
        throw new Error(`shots/${name} has no shot as its default export.`);
      }
      if (found.some((other) => other.id === shot.id)) throw new Error(`Two recipes take ${shot.id}.`);
      found.push(shot);
    }
  }
  return found;
}

/**
 * Runs a shot's steps and captures its window.
 * @param {Shot} shot
 */
async function take(shot) {
  await reset();
  if (!shot.wide) return takeAsItIs(shot);
  // Widened for this shot only, and put back however it ends, so the
  // shots after it see the window as it was.
  const was = await setMainBounds(app.main, WIDE);
  try {
    const width = await app.main.evaluate(() => window.innerWidth);
    if (Math.abs(width - WIDE.width) > 40) {
      const screen = await app.main.evaluate(() => `${window.screen.availWidth} × ${window.screen.availHeight}`);
      throw new Error(`The window would widen only to ${width} points, on a screen of ${screen}.`);
    }
    return await takeAsItIs(shot);
  } finally {
    await setMainBounds(app.main, was).catch((error) => console.warn(`  the window wasn’t put back: ${error.message}`));
  }
}

/**
 * Runs a shot's steps in the window as it stands, and captures it.
 * @param {Shot} shot
 */
async function takeAsItIs(shot) {
  const page = shot.window === 'launcher' ? app.launcher : app.main;
  // A file in a folder of its own is made by the recipe's steps, such as
  // copies of photos to rename; the rest must be among the samples.
  for (const file of (shot.files ?? []).filter((name) => !name.includes('/'))) {
    if (!existsSync(path.join(SAMPLES, file))) throw new Error(`The sample ${file} isn't in shots/samples.`);
  }
  if (shot.window === 'main') await app.main.bringToFront().catch(() => {});
  await shot.steps(helpers(page));
  await sleep(600);
  // A page may still be making something after the steps, such as Video
  // to GIF's preview of a large video: given half a minute to finish, so
  // the picture isn't refused for a spinner a moment's wait would end.
  const settled = Date.now() + 30_000;
  while (
    Date.now() < settled &&
    (await page
      .evaluate(() => [...document.querySelectorAll('.animate-spin')].some((el) => el.getBoundingClientRect().width > 0))
      .catch(() => false))
  ) {
    await sleep(1000);
  }
  // What the page says is read before and after the picture is taken, and
  // must be the same both times, so that what is checked is what was taken:
  // Home's search field, for one, shows a new suggestion every few seconds.
  for (let tries = 0; tries < 5; tries++) {
    const before = await pageText(page);
    await refuse(shot, page);
    const png = shot.window === 'screen' ? await captureScreen() : await capture(page, shot);
    if ((await pageText(page)) === before) return png;
    // Home's suggestion can change every time on a slow Mac. After a few
    // tries the picture is kept if what showed after it passes the checks
    // too: it shows one or the other, both of them checked.
    if (tries >= 2) {
      await refuse(shot, page);
      return png;
    }
    await sleep(700);
  }
  throw new Error('It kept changing as it was taken.');
}

/**
 * What a page shows in words, for knowing whether it changed; numbers are
 * left out, as a clock or a count may tick over between the two readings
 * without the picture being any less right.
 * @param {import('playwright-core').Page} page
 */
async function pageText(page) {
  return (await visibleText(page)).replace(/\d/g, '');
}

/** Back to a known state: Home, no tabs, launcher hidden. */
async function reset() {
  try {
    if (await app.launcher.evaluate(() => document.visibilityState === 'visible')) {
      await app.launcher.keyboard.press('Escape');
      await sleep(400);
      await app.launcher.keyboard.press('Escape');
    }
  } catch {
    // The launcher may be reloading.
  }
  try {
    await closeTabs(app.main);
  } catch {
    // Nothing to close.
  }
  await recover();
}

/**
 * Loads the main window's page again if its process has ended, which leaves
 * it empty. The app does this itself too, but only after a wait.
 */
async function recover() {
  const empty = await app.main
    .evaluate(() => document.body.innerText.trim().length === 0)
    .catch(() => true);
  if (!empty) return;
  console.log('  the main window was empty, so its page is loaded again');
  await app.main.goto(MAIN_PAGE, { timeout: 60_000 }).catch(() => {});
  await waitForWords(app.main, 'What would you like to do?', { timeout: 60_000 }).catch(() => {});
  await app.main.emulateMedia({ reducedMotion: 'reduce' }).catch(() => {});
}

/**
 * The helpers a recipe's steps are given.
 * @param {import('playwright-core').Page} page
 * @returns {import('../../shots/types').ShotHelpers}
 */
function helpers(page) {
  const main = app.main;
  return {
    page,
    main,
    sample: (name) => path.join(SAMPLES, name),
    async openTool(toolId, files = []) {
      const query = files.map((name) => `file=${encodeURIComponent(path.join(SAMPLES, name))}`).join('&');
      await openLink(`offlane://${toolId}${query ? `?${query}` : ''}`);
      await sleep(1000);
      console.log(`  opened ${toolId}: the window shows ${await describe(main)}`);
      // A plain tool's page is headed by its name; one with an editor of
      // its own, by the file open in it.
      const name = toolNames.get(toolId);
      const stem = files[0] ? path.basename(files[0]).replace(/\.[^.]+$/, '') : undefined;
      const deadline = Date.now() + 30_000;
      // Home lists every tool by name too, so the tool's own tab must be
      // there as well: a link the app doesn't take leaves Home showing.
      const tabbed = () => main.evaluate(() => document.querySelector('[role="tab"] button[aria-label^="Close "]') !== null);
      while (!(await tabbed()) || (!(await hasWords(main, name ?? toolId)) && !(stem && (await hasWords(main, stem))))) {
        if (Date.now() > deadline) throw new Error(`${name ?? toolId} never opened in a tab of its own.`);
        await sleep(500);
      }
      await sleep(1500);
    },
    async openSettings(group) {
      await openLink(`offlane://settings${group ? `/${group}` : ''}`);
      await sleep(1500);
    },
    async openHistory() {
      await openLink('offlane://history');
      await sleep(1500);
    },
    async openHome() {
      await openLink('offlane://home');
      await sleep(1500);
    },
    async openFromHome(toolId) {
      await openLink('offlane://home');
      await sleep(1500);
      const name = toolNames.get(toolId) ?? toolId;
      // Home lists every tool as a link to its page, as the sidebar does in
      // groups that may be folded away; the tile on Home is pressed, as a
      // person would press it.
      const point = await main.evaluate((toolId) => {
        const links = [...document.querySelectorAll(`a[href$="/${toolId}"]`)].filter((link) => {
          const box = link.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && !link.closest('[inert], [aria-hidden="true"], nav, aside');
        });
        const link = links[links.length - 1];
        if (!link) return null;
        link.scrollIntoView({ block: 'center' });
        const box = link.getBoundingClientRect();
        return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      }, toolId);
      if (!point) throw new Error(`Home has no tile for ${name}.`);
      await sleep(500);
      await main.mouse.click(point.x, point.y);
      const deadline = Date.now() + 30_000;
      const tabbed = () =>
        main.evaluate(
          (name) =>
            [...document.querySelectorAll('[role="tab"]')].some((tab) => /** @type {HTMLElement} */ (tab).innerText.includes(name)),
          name,
        );
      while (!(await tabbed())) {
        if (Date.now() > deadline) throw new Error(`${name} never opened in a tab of its own.`);
        await sleep(500);
      }
      await sleep(1500);
    },
    async openLauncher() {
      await openLauncherFromMenu();
      await waitForVisible(app.launcher);
      // A hidden launcher's page can still count as visible: give it the
      // moment it takes to show and empty its field.
      await sleep(1500);
      // A first opening starts with a walkthrough of the launcher.
      if (await hasButton(app.launcher, 'Skip')) {
        await press(app.launcher, 'Skip', { exact: true });
        await sleep(800);
      }
    },
    async run(itemId) {
      await openLink(`offlane://run/${itemId}`);
      await sleep(1500);
      // An item that shows in the launcher may first bring its walkthrough.
      if (await hasButton(app.launcher, 'Skip')) {
        await press(app.launcher, 'Skip', { exact: true });
        await sleep(800);
      }
    },
    press: (words, options) => press(page, words, options),
    async type(text) {
      // The launcher empties its field as it shows, which can come just
      // after it is typed in: type again until the words stay.
      const field = app.launcher.locator('input').first();
      for (let attempt = 0; attempt < 5; attempt++) {
        await field.fill(text, { timeout: 20_000 });
        await sleep(1000);
        if ((await field.inputValue()) === text) return;
      }
      throw new Error(`The launcher's field would not keep “${text}”.`);
    },
    async runTool(options = {}) {
      // The PDF tools draw their pages with one brand button under them,
      // which ⌘↵ doesn't reach; the other tools run on ⌘↵.
      const desk = await main.evaluate(() => {
        const button = [...document.querySelectorAll('main button.bg-brand')].find(
          (el) => el.getBoundingClientRect().width > 0,
        );
        if (!button) return null;
        if (button.getAttribute('aria-disabled') === 'true') return { off: button.textContent?.trim() ?? '' };
        /** @type {HTMLElement} */ (button).click();
        return { off: null };
      });
      if (desk?.off !== null && desk?.off !== undefined) throw new Error(`“${desk.off}” can’t be pressed yet.`);
      if (desk) await waitForDesk(main, options.timeout ?? 90_000);
      else {
        await main.keyboard.press('Meta+Enter');
        await waitForResults(main, options.timeout ?? 90_000);
      }
    },
    async fill(selector, text) {
      await page.locator(selector).first().fill(text, { timeout: 20_000 });
      await sleep(800);
    },
    key: async (keys) => {
      await page.keyboard.press(keys);
      await sleep(500);
    },
    waitFor: (words, options) => waitForWords(page, words, options),
    waitForGone: (words, options) => waitForWords(page, words, { ...options, gone: true }),
    pause: (ms) => sleep(ms),
    async copy(text) {
      await copyText(text);
      await sleep(1500);
    },
    async copyPicture(name) {
      await copyPicture(path.join(SAMPLES, name));
      await sleep(1500);
    },
    async drop(names, selector) {
      const files = names.map((name) => path.join(SAMPLES, name));
      for (const file of files) if (!existsSync(file)) throw new Error(`The sample ${path.basename(file)} isn't there.`);
      const point = await page.evaluate((selector) => {
        const element = selector ? document.querySelector(selector) : null;
        const box = element?.getBoundingClientRect();
        return box
          ? { x: box.left + box.width / 2, y: box.top + box.height / 2 }
          : { x: innerWidth / 2, y: innerHeight / 2 };
      }, selector ?? null);
      // Dragged in as Finder would: entering, moving over and dropping, each
      // with the files, which the page is given with their real paths.
      const cdp = await page.context().newCDPSession(page);
      try {
        const data = { items: [], files, dragOperationsMask: 1 | 16 };
        for (const type of ['dragEnter', 'dragOver', 'drop']) {
          await cdp.send('Input.dispatchDragEvent', { type, ...point, data });
          await sleep(300);
        }
      } finally {
        await cdp.detach().catch(() => {});
      }
      await sleep(1500);
    },
    async choose(selector, names) {
      const files = names.map((name) => path.join(SAMPLES, name));
      // Through the debugger itself, which hands the input the files where
      // they are, so the page reads their real paths, rather than copies.
      const cdp = await page.context().newCDPSession(page);
      try {
        const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
        const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
        if (!nodeId) throw new Error(`No file input at ${selector}.`);
        await cdp.send('DOM.setFileInputFiles', { nodeId, files });
      } finally {
        await cdp.detach().catch(() => {});
      }
      await sleep(1500);
    },
    async pick(label, choice) {
      // An option's button is labelled with its name and value, as
      // “Rotate: None”, and opens its list of choices on a real press of the
      // pointer, which a click made inside the page doesn't give.
      const button = page.locator(`[role="menubar"] button[aria-haspopup][aria-label^="${label}: "]`).first();
      await button.scrollIntoViewIfNeeded({ timeout: 20_000 });
      const before = await button.getAttribute('aria-label');
      await button.click({ timeout: 20_000 });
      await page.getByRole('option').first().waitFor({ timeout: 10_000 });
      // The choice by its name alone, or else the one whose words begin
      // with it, for a list that adds a line under each.
      const exactly = page.getByRole('option', { name: choice, exact: true });
      const option = (await exactly.count()) > 0 ? exactly.first() : page.getByRole('option').filter({ hasText: choice }).first();
      await option.click({ timeout: 10_000 });
      await sleep(1200);
      const now = await button.getAttribute('aria-label');
      if (now === before) throw new Error(`${label} would not take “${choice}”; it still says “${now}”.`);
    },
    async answerOpenDialog(name) {
      await answerOpenDialog(path.join(SAMPLES, name));
    },
    async leaveOutHidden() {
      const words = hidden.flatMap((tool) => [tool.name, tool.needs, tool.program]).filter(Boolean);
      await page.evaluate((words) => {
        const named = (/** @type {string} */ text) =>
          words.some((word) => new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text));
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        /** @type {Text[]} */
        const nodes = [];
        while (walker.nextNode()) nodes.push(/** @type {Text} */ (walker.currentNode));
        for (const node of nodes) {
          const text = node.textContent ?? '';
          if (!named(text)) continue;
          // Sentence by sentence, keeping the rest of the paragraph.
          const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text];
          node.textContent = sentences.filter((sentence) => !named(sentence)).join('').trimEnd();
        }
      }, words);
      await sleep(400);
    },
    async drag(from, to, options = {}) {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: options.steps ?? 12 });
      await page.mouse.up();
      await sleep(600);
    },
  };
}

/**
 * Waits until a tool's run has finished, its results shown with nothing
 * still at work, and brings them into view.
 * @param {import('playwright-core').Page} page
 * @param {number} timeout
 */
async function waitForResults(page, timeout) {
  const deadline = Date.now() + timeout;
  await sleep(1500);
  for (;;) {
    const state = await page.evaluate(() => {
      const results = document.querySelector('[data-results]');
      const cards = results?.querySelectorAll('[data-result-action], button[aria-label="More actions"]').length ?? 0;
      const spinning = [...document.querySelectorAll('.animate-spin')].filter(
        (el) => el.getBoundingClientRect().width > 0,
      ).length;
      const failed = [...(results?.querySelectorAll('[role="alert"]') ?? [])].map((el) =>
        /** @type {HTMLElement} */ (el).innerText.trim(),
      );
      const unfinished = /** @type {HTMLElement | undefined} */ (results)?.innerText.includes('Didn’t finish') ?? false;
      // A card still at work has a bar and a Cancel button; with less motion
      // asked for, the spinner beside it may not count as spinning.
      const working =
        (results?.querySelector('[role="progressbar"]') ?? null) !== null ||
        [...(results?.querySelectorAll('button') ?? [])].some(
          (button) => button.textContent?.trim() === 'Cancel' && button.getBoundingClientRect().width > 0,
        );
      return { cards, spinning: spinning + (working ? 1 : 0), failed, unfinished };
    });
    if (state.failed.length) throw new Error(`The run failed: “${state.failed[0]}”.`);
    if (state.unfinished) throw new Error('The run failed: its card says it didn’t finish.');
    if (state.cards > 0 && state.spinning === 0) break;
    if (Date.now() > deadline) throw new Error('The run did not finish in time.');
    await sleep(1000);
  }
  // Each card's small picture of the file follows a moment later, when
  // macOS has drawn it; it is waited for, but a card without one is kept.
  const pictured = Date.now() + 20_000;
  while (Date.now() < pictured) {
    const waiting = await page.evaluate(() => {
      const cards = document.querySelectorAll('[data-results] button[aria-label="More actions"]').length;
      const pictures = [...document.querySelectorAll('[data-results] img')].filter(
        (img) => /** @type {HTMLImageElement} */ (img).complete && /** @type {HTMLImageElement} */ (img).naturalWidth > 0,
      ).length;
      return pictures < cards;
    });
    if (!waiting) break;
    await sleep(1000);
  }
  await page.evaluate(() => {
    const cards = document.querySelectorAll('[data-results] [data-result-action], [data-results] button[aria-label="More actions"]');
    cards[cards.length - 1]?.scrollIntoView({ block: 'center' });
    // The app puts the keyboard's focus on the newest card's button, whose
    // ring would read as something to press in a picture.
    /** @type {HTMLElement | null} */ (document.activeElement)?.blur();
  });
  await sleep(1200);
}

/**
 * Waits for a PDF tool's run to finish: the Result strip under its pages
 * shows what it saved, with nothing still at work.
 * @param {import('playwright-core').Page} page
 * @param {number} timeout
 */
async function waitForDesk(page, timeout) {
  const deadline = Date.now() + timeout;
  await sleep(1500);
  for (;;) {
    const state = await page.evaluate(() => {
      const strip = document.querySelector('section[aria-label="Result"]');
      if (!strip) return { shown: false, busy: false, failed: '' };
      const busy =
        [...strip.querySelectorAll('button')].some((el) => el.textContent?.trim() === 'Cancel') ||
        strip.querySelector('[role="progressbar"]') !== null;
      const failed = strip.querySelector('svg.text-red-600') ? /** @type {HTMLElement} */ (strip).innerText.trim() : '';
      return { shown: true, busy, failed };
    });
    if (state.failed) throw new Error(`The run failed: “${state.failed}”.`);
    if (state.shown && !state.busy) break;
    if (Date.now() > deadline) throw new Error('The run did not finish in time.');
    await sleep(1000);
  }
  await sleep(1500);
}

/**
 * What a page shows, for the run's log: its address and how much text.
 * @param {import('playwright-core').Page} page
 */
async function describe(page) {
  const pages = app.browser.contexts().flatMap((context) => context.pages().map((p) => p.url()));
  const shown = await page
    .evaluate(() => `${location.href}, ${document.body.innerText.length} characters`)
    .catch((error) => `nothing it can be asked (${error instanceof Error ? error.message : error})`);
  return `${shown}; pages open: ${pages.join(', ')}`;
}

/** @param {import('playwright-core').Page} page */
async function waitForVisible(page) {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (await page.evaluate(() => document.visibilityState === 'visible')) return;
    await sleep(300);
  }
  throw new Error('The launcher did not show.');
}

/**
 * Stops a picture that shows what no page should: an error, a spinner, a
 * first start's screens, who the Mac's user is, or a tool that is off until
 * a person turns it on.
 * @param {Shot} shot
 * @param {import('playwright-core').Page} page
 */
async function refuse(shot, page) {
  const text = await visibleText(page);
  const seen = await page.evaluate(() => {
    const visible = (/** @type {Element} */ el) => {
      const box = el.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden';
    };
    return {
      alerts: [...document.querySelectorAll('[role="alert"]')]
        .filter(visible)
        .map((el) => /** @type {HTMLElement} */ (el).innerText.trim())
        .filter(Boolean),
      spinning: [...document.querySelectorAll('.animate-spin')].filter(visible).length,
    };
  });
  // A page that shows nothing is no picture.
  if (text.trim().length < 20) throw new Error('It shows an empty page.');
  const allow = shot.allow ?? [];
  const allowed = (/** @type {string} */ text) => allow.some((words) => text.includes(words));
  const alerts = seen.alerts.filter((text) => !allowed(text));
  if (alerts.length) throw new Error(`It shows an error: “${alerts[0]}”.`);
  if (seen.spinning) throw new Error('It shows a spinner: something is still at work.');
  // A run that failed says so on its card rather than in an alert.
  // Nor is a picture with a question left open over it.
  const failedWords = ['Something went wrong', 'Didn’t finish', 'fetch failed', 'Try Again', 'Close this tab?'];
  for (const words of [...(shot.firstStart ? [] : FIRST_RUN_WORDS), ...failedWords]) {
    if (text.includes(words) && !allowed(words)) throw new Error(`It shows “${words}”.`);
  }
  const user = userInfo().username;
  if (text.includes(homedir()) || new RegExp(`\\b${user}\\b`).test(text)) {
    throw new Error('It shows the name of the Mac’s user or their home folder.');
  }
  if (text.includes(path.relative(homedir(), ROOT))) throw new Error('It shows the folder the runner works in.');
  // Compared with spaces and punctuation taken out, since a name may be
  // written with a hyphen in the app and without one in its manifest.
  const squash = (/** @type {string} */ words) => words.toLowerCase().replace(/[^a-z0-9]/g, '');
  const squashed = squash(text);
  for (const tool of hidden) {
    for (const words of [tool.name, tool.needs, tool.program]) {
      if (words && squashed.includes(squash(words))) {
        throw new Error('It shows a tool that is off until a person turns it on.');
      }
    }
  }
}

/**
 * The page at twice its size, its window drawn round it.
 * @param {import('playwright-core').Page} page
 * @param {Shot} shot
 */
async function capture(page, shot) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const size = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
    await cdp.send('Emulation.setDeviceMetricsOverride', { ...size, deviceScaleFactor: SCALE, mobile: false });
    await sleep(700);
    /** @type {{ x: number, y: number, width: number, height: number, scale: number } | undefined} */
    let clip;
    if (shot.crop) {
      const box = await page.locator(shot.crop).first().boundingBox({ timeout: 10_000 });
      if (!box) throw new Error(`Nothing to crop to at ${shot.crop}.`);
      clip = { ...box, scale: 1 };
    }
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: false });
    const png = Buffer.from(data, 'base64');
    if (shot.window === 'launcher') await keepScreen(shot.id, page);
    if (clip) return png;
    return shot.window === 'launcher' ? frameLauncher(png) : frameMain(png);
  } finally {
    await cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => {});
    await cdp.detach().catch(() => {});
  }
}

/**
 * What the screen itself showed of the launcher, and the colours its page
 * was drawn with, kept with the run's report to check its pictures against.
 * @param {string} id
 * @param {import('playwright-core').Page} page
 */
async function keepScreen(id, page) {
  const folder = path.join(args.out, 'screen');
  await mkdir(folder, { recursive: true });
  const base = path.join(folder, id.replaceAll(':', '-'));
  await runCommand('screencapture', ['-x', `${base}.png`]).catch(() => {});
  const drawn = await page.evaluate(() => ({
    mode: document.documentElement.dataset.launcherMode ?? '',
    tint: getComputedStyle(document.documentElement).getPropertyValue('--color-launcher-tint'),
    dark: matchMedia('(prefers-color-scheme: dark)').matches,
  }));
  await writeFile(`${base}.json`, `${JSON.stringify(drawn)}\n`);
}

/** The whole screen, as macOS shows it. */
async function captureScreen() {
  const file = path.join(args.out, 'screen.png');
  await runCommand('screencapture', ['-x', file]);
  return readFile(file);
}

/**
 * Keeps a picture, unless it looks the same as the one already kept.
 * @param {Shot} shot
 * @param {Buffer} png
 * @returns {Promise<Omit<Outcome, 'seconds'>>}
 */
async function keep(shot, png) {
  const before = Object.hasOwn(list, shot.id) ? list[shot.id] : undefined;
  const beforePath = before && path.join(PICTURES, before.file);
  if (beforePath && existsSync(beforePath)) {
    const share = await difference(await readFile(beforePath), png);
    if (share <= (shot.threshold ?? DEFAULT_THRESHOLD)) {
      // The same picture, now seen on this version: the list says so.
      if (before.app !== appVersion) {
        list[shot.id] = { ...before, app: appVersion };
        await writeFile(LIST, `${JSON.stringify(sortKeys(list), null, 2)}\n`);
      }
      return { id: shot.id, status: 'unchanged' };
    }
  }
  const bytes = await toWebp(png);
  const file = fileName(shot.id, bytes);
  const { default: sharp } = await import('sharp');
  const { width = 0, height = 0 } = await sharp(png).metadata();
  await writeFile(path.join(PICTURES, file), bytes);
  if (beforePath && before.file !== file) await rm(beforePath, { force: true });
  list[shot.id] = { file, width: Math.round(width / SCALE), height: Math.round(height / SCALE), app: appVersion };
  // Written as each picture is kept, so a run stopped part-way leaves the
  // list true to the pictures there.
  await writeFile(LIST, `${JSON.stringify(sortKeys(list), null, 2)}\n`);
  return { id: shot.id, status: before ? 'changed' : 'new', bytes: bytes.length };
}

/**
 * What the screen showed when a try failed, for reading the run afterwards.
 * @param {string} id
 * @param {number} attempt
 */
async function saveDebug(id, attempt) {
  const base = path.join(args.out, 'failed', `${id.replaceAll(':', '-')}.${attempt}`);
  await mkdir(path.dirname(base), { recursive: true });
  await saveDom(id, `failed-${attempt}`);
  await app.main.screenshot({ path: `${base}.main.png`, timeout: 30_000 }).catch(() => {});
  await app.launcher.screenshot({ path: `${base}.launcher.png`, timeout: 30_000 }).catch(() => {});
  for (const [name, page] of [['main', app.main], ['launcher', app.launcher]]) {
    const text = await page.evaluate(() => document.body.innerText).catch(() => '');
    await writeFile(`${base}.${name}.txt`, text);
  }
}

/**
 * The page's elements as they stood, both windows, kept with the report: what
 * a recipe's steps can find and press is read from these.
 * @param {string} id
 * @param {string} when 'taken', or which failed try
 */
async function saveDom(id, when) {
  const folder = path.join(args.out, 'dom');
  await mkdir(folder, { recursive: true });
  for (const [name, page] of /** @type {const} */ ([['main', app.main], ['launcher', app.launcher]])) {
    // Drawings' outlines are left out: they are most of a page's weight and
    // say nothing about what is on it.
    const html = await page
      .evaluate(() => document.body.outerHTML.replace(/ d="[^"]*"/g, ''))
      .catch(() => '');
    await writeFile(path.join(folder, `${id.replaceAll(':', '-')}.${when}.${name}.html`), html);
  }
}

/** The run's report, contact sheet and failures, for the workflow to show. */
async function report() {
  const minutes = ((Date.now() - started) / 60_000).toFixed(1);
  const failed = outcomes.filter((o) => o.status === 'failed');
  const total = Object.values(list).length;
  const lines = [
    `## Screenshots on Offlane ${appVersion}`,
    '',
    `${outcomes.length} shots in ${minutes} minutes: ` +
      ['new', 'changed', 'unchanged', 'failed', 'skipped']
        .map((status) => `${outcomes.filter((o) => o.status === status).length} ${status}`)
        .join(', ') +
      `. ${total} pictures kept in all.`,
    '',
    '| Shot | Outcome | Size | Seconds |',
    '| --- | --- | ---: | ---: |',
    ...outcomes.map(
      (o) =>
        `| ${o.id} | ${o.status}${o.reason ? `: ${o.reason.replaceAll('|', '/')}` : ''} | ${
          o.bytes ? `${Math.round(o.bytes / 1024)} KB` : ''
        } | ${Math.round(o.seconds)} |`,
    ),
    '',
  ];
  await writeFile(path.join(args.out, 'report.md'), lines.join('\n'));
  await writeFile(path.join(args.out, 'failures.json'), `${JSON.stringify(failed, null, 2)}\n`);
  if (sheet.length) await writeFile(path.join(args.out, 'contact-sheet.png'), await contactSheet(sheet));
  console.log(lines.join('\n'));
}

/**
 * @template T
 * @param {Record<string, T>} record
 */
function sortKeys(record) {
  return Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));
}
