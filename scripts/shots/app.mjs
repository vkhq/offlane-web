// Driving the installed app for the screenshots: starting it with its pages
// open to a debugger, getting past the screens of a first start, and the
// helpers a recipe's steps are given (see shots/types.ts).
//
// The Macs GitHub lends draw slowly, so presses are made inside the page by
// a button's visible words, rather than as pointer events that must wait for
// the button to be still, and every wait is generous.

import { execFile, spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import { chromium } from 'playwright-core';

const run = promisify(execFile);

export const APP = '/Applications/Offlane.app/Contents/MacOS/Offlane';
const PORT = 9333;
const MAIN_URL = 'app://bundle/main_window/';
const LAUNCHER_URL = 'app://bundle/launcher_window/';

/** Words on the screens of a first start; no picture may show them. */
export const FIRST_RUN_WORDS = ['Choose Your Toolkits', 'Share Anonymous Usage Data'];

/**
 * Starts the app, connected to over the debugger port, and waits for both of
 * its pages.
 * @param {string} logFile where the app's own output goes
 */
export async function startApp(logFile) {
  const log = createWriteStream(logFile, { flags: 'a' });
  const child = spawn(APP, [`--remote-debugging-port=${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  const deadline = Date.now() + 120_000;
  for (;;) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (response.ok) break;
    } catch {
      // Not listening yet.
    }
    if (Date.now() > deadline) throw new Error('The app did not open its debugger port within two minutes.');
    await sleep(1000);
  }
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`, { timeout: 120_000 });
  const main = await findPage(browser, MAIN_URL);
  const launcher = await findPage(browser, LAUNCHER_URL);
  // With less motion the app shows each thing whole: a placeholder that
  // types itself out shows its whole word, and nothing is caught mid-fade.
  for (const page of [main, launcher]) await page.emulateMedia({ reducedMotion: 'reduce' });
  return { child, browser, main, launcher };
}

/**
 * @param {import('playwright-core').Browser} browser
 * @param {string} prefix
 */
async function findPage(browser, prefix) {
  const deadline = Date.now() + 120_000;
  for (;;) {
    for (const context of browser.contexts()) {
      const page = context.pages().find((candidate) => candidate.url().startsWith(prefix));
      if (page) return page;
    }
    if (Date.now() > deadline) throw new Error(`No page at ${prefix} within two minutes.`);
    await sleep(1000);
  }
}

/**
 * Opens an offlane:// link, as clicking one would.
 * @param {string} url
 */
export async function openLink(url) {
  await run('open', [url]);
}

/**
 * Whether these words are on the page, where they can be seen.
 * @param {import('playwright-core').Page} page
 * @param {string} words
 */
export async function hasWords(page, words) {
  return page.evaluate((w) => document.body.innerText.includes(w), words);
}

/**
 * Presses the button, link or row whose visible words are these, or whose
 * label is: one whose words are exactly these first, then one that has them
 * among others, the smallest such.
 * @param {import('playwright-core').Page} page
 * @param {string} words
 * @param {{ exact?: boolean, timeout?: number }} [options]
 */
export async function press(page, words, options = {}) {
  const deadline = Date.now() + (options.timeout ?? 20_000);
  for (;;) {
    const pressed = await page.evaluate(
      ({ words, exact }) => {
        const norm = (/** @type {string} */ s) => s.replace(/\s+/g, ' ').trim();
        const seen = (/** @type {Element} */ el) => {
          const box = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          return box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && !el.closest('[aria-hidden="true"]');
        };
        const everything = [
          ...document.querySelectorAll(
            'button, a, [role="button"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"], [role="radio"], [role="tab"], [role="switch"], [role="checkbox"], label, summary',
          ),
        ];
        const all = everything.filter(seen);
        const text = (/** @type {Element} */ el) => norm(/** @type {HTMLElement} */ (el).innerText ?? '');
        const label = (/** @type {Element} */ el) => norm(el.getAttribute('aria-label') ?? '');
        const exactly = (/** @type {Element} */ el) => text(el) === words || label(el) === words;
        let found = all.filter(exactly);
        // One further down a long list may not be drawn until it is
        // scrolled to: an exact match there is scrolled to and pressed.
        if (found.length === 0) {
          found = everything.filter((el) => exactly(el) && !el.closest('[aria-hidden="true"]'));
        }
        if (found.length === 0 && !exact) {
          found = all
            .filter((el) => text(el).includes(words))
            .sort((a, b) => text(a).length - text(b).length);
        }
        const target = /** @type {HTMLElement | undefined} */ (found[0]);
        if (!target || /** @type {HTMLButtonElement} */ (target).disabled) return false;
        target.scrollIntoView({ block: 'center' });
        target.click();
        return true;
      },
      { words, exact: options.exact ?? false },
    );
    if (pressed) return;
    if (Date.now() > deadline) throw new Error(`Nothing to press with the words “${words}”.`);
    await sleep(500);
  }
}

/**
 * The words a person would see on the page now: those drawn inside the
 * window and not hidden or faded away, with what fields hold and their
 * hints. A page keeps more than it shows (a closed dialog, a menu), and
 * only what shows may be checked against what a picture must not show.
 * @param {import('playwright-core').Page} page
 */
export async function visibleText(page) {
  return page.evaluate(() => {
    /** @type {Map<Element, boolean>} */
    const known = new Map();
    const shown = (/** @type {Element | null} */ el) => {
      if (!el) return true;
      const cached = known.get(el);
      if (cached !== undefined) return cached;
      const style = getComputedStyle(el);
      const result =
        style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0.05 && shown(el.parentElement);
      known.set(el, result);
      return result;
    };
    const inView = (/** @type {DOMRect} */ box) =>
      box.width > 0 && box.height > 0 && box.bottom > 0 && box.right > 0 && box.top < innerHeight && box.left < innerWidth;
    const words = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = (node.textContent ?? '').trim();
      if (!text || !shown(node.parentElement)) continue;
      range.selectNodeContents(node);
      if (inView(range.getBoundingClientRect())) words.push(text);
    }
    for (const field of document.querySelectorAll('input, textarea')) {
      const input = /** @type {HTMLInputElement} */ (field);
      if (!shown(input) || !inView(input.getBoundingClientRect())) continue;
      words.push(input.value || input.placeholder || '');
    }
    return words.join('\n');
  });
}

/**
 * Whether there is a button with exactly these words on it.
 * @param {import('playwright-core').Page} page
 * @param {string} words
 */
export async function hasButton(page, words) {
  return page.evaluate(
    (w) => [...document.querySelectorAll('button')].some((b) => b.innerText.trim() === w && b.getBoundingClientRect().width > 0),
    words,
  );
}

/**
 * Waits until the words are on the page, or are gone from it.
 * @param {import('playwright-core').Page} page
 * @param {string} words
 * @param {{ timeout?: number, gone?: boolean }} [options]
 */
export async function waitForWords(page, words, options = {}) {
  const deadline = Date.now() + (options.timeout ?? 30_000);
  for (;;) {
    if ((await hasWords(page, words)) !== Boolean(options.gone)) return;
    if (Date.now() > deadline) {
      throw new Error(options.gone ? `“${words}” was still there.` : `“${words}” never showed.`);
    }
    await sleep(400);
  }
}

/**
 * Gets past the screens of a first start, if they show: the toolkits
 * (installing none for now), and the question about sharing usage data.
 * @param {import('playwright-core').Page} main
 * @param {() => Promise<void>} atToolkits run while the toolkits show, first
 */
export async function passFirstStart(main, atToolkits) {
  const deadline = Date.now() + 90_000;
  let seenToolkits = false;
  while (Date.now() < deadline) {
    if (await hasWords(main, 'Choose Your Toolkits')) {
      if (!seenToolkits) {
        seenToolkits = true;
        await sleep(1500);
        await atToolkits();
      }
      await press(main, (await hasButton(main, 'Not Now')) ? 'Not Now' : 'Continue', { exact: true });
      await sleep(1500);
    } else if (await hasWords(main, 'Share Anonymous Usage Data')) {
      await press(main, 'Not Now', { exact: true });
      await sleep(1500);
    } else if (await hasWords(main, 'What would you like to do?')) {
      // Home is showing; give either screen a moment to follow it.
      await sleep(3000);
      if (!(await anyWords(main, FIRST_RUN_WORDS))) return;
    } else {
      await sleep(1000);
    }
  }
}

/**
 * @param {import('playwright-core').Page} page
 * @param {readonly string[]} list
 */
async function anyWords(page, list) {
  for (const words of list) if (await hasWords(page, words)) return true;
  return false;
}

/** Closes every tab but Home in the main window, so each picture starts clean.
 * @param {import('playwright-core').Page} main
 */
export async function closeTabs(main) {
  // Settings opens over the tabs and stays open as the tabs under it
  // change, so it is closed first.
  for (let i = 0; i < 3; i++) {
    const open = await main.evaluate(() => {
      const button = /** @type {HTMLElement | null} */ (document.querySelector('button[aria-label="Close settings"]'));
      button?.click();
      return Boolean(button);
    });
    if (!open) break;
    await sleep(800);
  }
  for (let i = 0; i < 30; i++) {
    const closed = await main.evaluate(() => {
      const button = /** @type {HTMLElement | null} */ (
        document.querySelector('[role="tab"] button[aria-label^="Close "]')
      );
      button?.click();
      return Boolean(button);
    });
    if (!closed) return;
    await sleep(600);
    // A tool with changes not yet saved, such as cuts made in Split PDF,
    // asks before its tab closes; what a picture set up isn't kept.
    if (await hasButton(main, 'Close Without Saving')) {
      await press(main, 'Close Without Saving', { exact: true });
      await sleep(600);
    }
  }
}

/**
 * Opens the launcher from the menu bar item's menu, through System Events.
 */
export async function openLauncherFromMenu() {
  await run('osascript', [
    '-e',
    'tell application "System Events" to tell process "Offlane"',
    '-e',
    'click menu bar item 1 of menu bar 2',
    '-e',
    'delay 0.5',
    '-e',
    'click menu item "Open Launcher" of menu 1 of menu bar item 1 of menu bar 2',
    '-e',
    'end tell',
  ]);
}

/**
 * Moves and sizes the main window, through System Events, as dragging its
 * corner would, and gives back where it was and how big, to put it back.
 * The window is told from the launcher's by its size, which the page knows.
 * @param {import('playwright-core').Page} main
 * @param {{ x: number, y: number, width: number, height: number }} bounds in points
 * @returns {Promise<{ x: number, y: number, width: number, height: number }>}
 */
export async function setMainBounds(main, bounds) {
  const now = await main.evaluate(() => ({ width: window.outerWidth, height: window.outerHeight }));
  const { stdout } = await run('osascript', [
    '-e',
    'tell application "System Events" to tell process "Offlane"',
    '-e',
    'repeat with w in windows',
    '-e',
    `if (item 1 of (size of w as list)) = ${now.width} and (item 2 of (size of w as list)) = ${now.height} then`,
    '-e',
    'set was to (position of w as list) & (size of w as list)',
    '-e',
    `set position of w to {${bounds.x}, ${bounds.y}}`,
    '-e',
    `set size of w to {${bounds.width}, ${bounds.height}}`,
    '-e',
    'set AppleScript\'s text item delimiters to ","',
    '-e',
    'return was as text',
    '-e',
    'end if',
    '-e',
    'end repeat',
    '-e',
    'end tell',
    '-e',
    'return "none"',
  ]);
  const was = stdout.trim().split(',').map(Number);
  if (was.length !== 4 || was.some(Number.isNaN)) {
    throw new Error(`No window of Offlane’s is ${now.width} × ${now.height} points, the main window’s size.`);
  }
  await sleep(1500);
  return { x: was[0], y: was[1], width: was[2], height: was[3] };
}

/**
 * Answers an Open dialog the app has shown with a file, as a person would:
 * Go to Folder (⇧⌘G), its path typed in, and Open.
 * @param {string} file its full path
 */
export async function answerOpenDialog(file) {
  const escaped = file.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
  await run('osascript', [
    '-e',
    'tell application "System Events" to tell process "Offlane"',
    '-e',
    'set frontmost to true',
    '-e',
    'delay 1',
    '-e',
    'keystroke "g" using {command down, shift down}',
    '-e',
    'delay 1',
    '-e',
    `keystroke "${escaped}"`,
    '-e',
    'delay 1',
    '-e',
    'key code 36',
    '-e',
    'delay 1.5',
    '-e',
    'key code 36',
    '-e',
    'end tell',
  ]);
  await sleep(1500);
}

/**
 * Puts text on the clipboard.
 * @param {string} text
 */
export async function copyText(text) {
  await new Promise((resolve, reject) => {
    const child = spawn('pbcopy', [], { stdio: ['pipe', 'ignore', 'inherit'] });
    child.on('error', reject);
    child.on('exit', (code) => (code === 0 ? resolve(undefined) : reject(new Error(`pbcopy ended with ${code}`))));
    child.stdin.end(text);
  });
}

/**
 * Puts a picture on the clipboard, as copying it in an app would.
 * @param {string} file the picture, a JPEG
 */
export async function copyPicture(file) {
  const escaped = file.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
  await run('osascript', ['-e', `set the clipboard to (read (POSIX file "${escaped}") as JPEG picture)`]);
}
