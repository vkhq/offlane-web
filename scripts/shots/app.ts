import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { promisify } from 'node:util';
import { listTargets, Page, waitForPort } from './cdp.ts';
import { inPage, type Action, type Answer, type Inspection, type Words } from './page.ts';

// Driving the released app: starting it with its debugging port open,
// finding its two pages, following offlane:// links, opening the launcher
// from the menu bar, and pressing, typing and reading inside the pages.

const run = promisify(execFile);
export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const APP = '/Applications/Offlane.app/Contents/MacOS/Offlane';
const PORT = 9333;

export type Which = 'main' | 'launcher';

const PAGE_URL: Record<Which, RegExp> = {
  main: /main_window/,
  launcher: /launcher_window/,
};

/** Words in the form the page's function takes. */
export function words(value: string | RegExp): Words {
  return typeof value === 'string' ? { text: value } : { pattern: value.source, flags: value.flags };
}

// Keys by name, with their codes, for pressing them through the protocol.
const KEYS: Record<string, { key: string; code: string; keyCode: number; text?: string }> = {
  Enter: { key: 'Enter', code: 'Enter', keyCode: 13, text: '\r' },
  Escape: { key: 'Escape', code: 'Escape', keyCode: 27 },
  Tab: { key: 'Tab', code: 'Tab', keyCode: 9 },
  Backspace: { key: 'Backspace', code: 'Backspace', keyCode: 8 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40 },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38 },
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39 },
  Space: { key: ' ', code: 'Space', keyCode: 32, text: ' ' },
};

const MODIFIERS: Record<string, number> = { Alt: 1, Control: 2, Meta: 4, Shift: 8 };

export class App {
  private process: ChildProcess | null = null;
  private readonly pages = new Map<Which, Page>();
  private watcher: ((which: Which, page: Page) => Promise<void>) | null = null;

  /** Calls `watcher` with each page as it is connected, such as to listen for its errors. */
  watch(watcher: (which: Which, page: Page) => Promise<void>): void {
    this.watcher = watcher;
  }

  /** Starts the app, with what it prints written to a file rather than the log. */
  async start(logFile: string): Promise<void> {
    const log = createWriteStream(logFile, { flags: 'a' });
    this.process = spawn(APP, [`--remote-debugging-port=${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] });
    this.process.stdout?.pipe(log);
    this.process.stderr?.pipe(log);
    await waitForPort(PORT, 60_000);
    // Both windows' pages are made as the app starts, the launcher's hidden.
    const end = Date.now() + 60_000;
    while (Date.now() < end) {
      const urls = (await listTargets(PORT)).map((target) => target.url);
      if (urls.some((url) => PAGE_URL.main.test(url)) && urls.some((url) => PAGE_URL.launcher.test(url))) return;
      await sleep(500);
    }
    throw new Error("the app's windows didn't appear");
  }

  get running(): boolean {
    return this.process !== null && this.process.exitCode === null && this.process.signalCode === null;
  }

  get pid(): number {
    if (!this.process?.pid) throw new Error("the app isn't running");
    return this.process.pid;
  }

  async quit(): Promise<void> {
    for (const page of this.pages.values()) page.close();
    this.pages.clear();
    if (!this.running) return;
    this.process?.kill();
    await sleep(2000);
  }

  /** One of the app's pages, connected once and again if it went away. */
  async page(which: Which): Promise<Page> {
    const known = this.pages.get(which);
    if (known) {
      try {
        await known.send('Runtime.evaluate', { expression: '1' }, 5000);
        return known;
      } catch {
        known.close();
        this.pages.delete(which);
      }
    }
    const target = (await listTargets(PORT)).find((each) => PAGE_URL[which].test(each.url));
    if (!target) throw new Error(`the ${which} window's page isn't there`);
    const page = await Page.open(target);
    this.pages.set(which, page);
    await this.watcher?.(which, page);
    return page;
  }

  async act(which: Which, action: Action): Promise<Answer> {
    const page = await this.page(which);
    return page.evaluate(inPage, action);
  }

  async inspect(which: Which): Promise<Inspection> {
    return (await this.act(which, { do: 'inspect' })) as Inspection;
  }

  /** Loads a page afresh, for when what it shows has gone. */
  async reload(which: Which): Promise<void> {
    await (await this.page(which)).send('Page.reload', {});
    await sleep(4000);
  }

  /**
   * Loads the main window afresh at Home, with no tabs. Closing tabs one by
   * one can leave the window blank on the runner, and a fresh page starts
   * every shot from the same place. The tabs it would bring back are kept
   * for the window's session, so they are forgotten first.
   */
  async home(): Promise<void> {
    const page = await this.page('main');
    const home = await page.evaluate(() => {
      sessionStorage.clear();
      return new URL('/main_window/', location.href).href;
    }, null);
    await page.send('Page.navigate', { url: home });
    await sleep(3000);
  }

  /** Follows an offlane:// link, as clicking it elsewhere would. */
  async open(link: string): Promise<void> {
    await run('open', [link]);
  }

  /** Opens the launcher from the menu bar item, as a person might. */
  async openLauncher(): Promise<void> {
    const script = `tell application "System Events" to tell menu bar item 1 of menu bar 2 of (first process whose unix id is ${this.pid})
      click
      click menu item "Open Launcher" of menu 1
    end tell`;
    await run('osascript', ['-e', script], { timeout: 30_000 });
  }

  /** Presses keys, such as 'Meta+K' or 'Escape', in one of the pages. */
  async keys(which: Which, combo: string): Promise<void> {
    const page = await this.page(which);
    const parts = combo.split('+');
    const name = parts.pop()!;
    const modifiers = parts.reduce((sum, part) => sum | (MODIFIERS[part] ?? 0), 0);
    const known = KEYS[name];
    const key = known ?? {
      key: name.toLowerCase(),
      code: /^[a-z]$/i.test(name) ? `Key${name.toUpperCase()}` : /^[0-9]$/.test(name) ? `Digit${name}` : name,
      keyCode: name.toUpperCase().charCodeAt(0),
      text: name.toLowerCase(),
    };
    // A shortcut sends no text; a plain key types its character.
    const shortcut = (modifiers & ~MODIFIERS.Shift) !== 0;
    const common = { modifiers, key: key.key, code: key.code, windowsVirtualKeyCode: key.keyCode, nativeVirtualKeyCode: key.keyCode };
    await page.send('Input.dispatchKeyEvent', {
      type: shortcut || !key.text ? 'rawKeyDown' : 'keyDown',
      ...common,
      ...(shortcut || !key.text ? {} : { text: key.text, unmodifiedText: key.text }),
    });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...common });
  }

  /** Types into the field that has focus, replacing what is selected there. */
  async insertText(which: Which, text: string): Promise<void> {
    const page = await this.page(which);
    if (text === '') await this.keys(which, 'Backspace');
    else await page.send('Input.insertText', { text });
  }
}
