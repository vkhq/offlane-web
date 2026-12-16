// The shape of a screenshot recipe, shots/<name>.ts. The runner in
// scripts/shots/ loads every file in this folder, runs each recipe's steps
// in the released app on one of GitHub's Macs, and takes the picture. See
// shots/README.md for how to write one.
//
// Only types live here: a recipe imports them with `import type`, which
// leaves nothing behind once the types are stripped, so Node can load the
// recipe as it is.

import type { Page } from 'playwright-core';

/** Which window a picture is taken of. */
export type ShotWindow =
  /** The main window, with its window buttons and rounded corners drawn in. */
  | 'main'
  /** The launcher, on its dark backing, with rounded corners. */
  | 'launcher'
  /** The whole screen, as macOS shows it. */
  | 'screen';

/** What the steps of a recipe are given to drive the app with. */
export interface ShotHelpers {
  /** The page of the window this shot is of (the main window for 'screen'). */
  page: Page;
  /** The main window's page, for Settings and tools in a launcher's shot. */
  main: Page;
  /** The absolute path of a file in shots/samples, by its name there. */
  sample(name: string): string;
  /** Opens a tool in a new tab, with these sample files added (by name). */
  openTool(toolId: string, files?: readonly string[]): Promise<void>;
  /**
   * Runs the tool on the page, as ⌘↵ does, and waits until its results show
   * (a minute and a half at most, unless a timeout in milliseconds is given).
   */
  runTool(options?: { timeout?: number }): Promise<void>;
  /** Opens Settings on a group, such as 'launcher' or 'toolkits'. */
  openSettings(group?: string): Promise<void>;
  /** Opens History. */
  openHistory(): Promise<void>;
  /** Opens Home. */
  openHome(): Promise<void>;
  /**
   * Opens a tool by pressing its tile on Home, for a tool a link doesn't
   * open, and waits for its own tab.
   */
  openFromHome(toolId: string): Promise<void>;
  /** Opens the launcher from the menu bar, with nothing typed. */
  openLauncher(): Promise<void>;
  /** Runs one of the launcher's items by its id, as offlane://run/<id> does. */
  run(itemId: string): Promise<void>;
  /** Presses the button, link or row whose visible words are these. */
  press(words: string, options?: { exact?: boolean }): Promise<void>;
  /** Types into the launcher's search field, replacing what was there. */
  type(text: string): Promise<void>;
  /** Types into the field a CSS selector finds, replacing what was there. */
  fill(selector: string, text: string): Promise<void>;
  /** Presses keys in the window, such as 'Meta+K' or 'ArrowDown'. */
  key(keys: string): Promise<void>;
  /** Waits until these words are on the page. */
  waitFor(words: string, options?: { timeout?: number }): Promise<void>;
  /** Waits until these words are no longer on the page. */
  waitForGone(words: string, options?: { timeout?: number }): Promise<void>;
  /** Waits this many milliseconds, for an animation to end. */
  pause(ms: number): Promise<void>;
  /** Puts text on the clipboard, as copying it would. */
  copy(text: string): Promise<void>;
  /** Puts a sample picture (a JPEG, by name) on the clipboard. */
  copyPicture(name: string): Promise<void>;
  /**
   * Drops sample files or folders (by name) on the window, as dragging them
   * from Finder would: at the middle of the element a CSS selector finds, or
   * of the window. The page is given real files with real paths.
   */
  drop(names: readonly string[], selector?: string): Promise<void>;
  /**
   * Gives the file input a CSS selector finds these sample files (by name),
   * as choosing them in its Open dialog would.
   */
  choose(selector: string, names: readonly string[]): Promise<void>;
  /**
   * Sets one of a tool's options: presses the option whose label is this,
   * as 'Rotate', then the choice in the menu it opens, as '90° Right'.
   */
  pick(label: string, choice: string): Promise<void>;
  /**
   * Answers the Open dialog the app shows with a sample file (by name), as a
   * person would: Go to Folder, its path, and Open.
   */
  answerOpenDialog(name: string): Promise<void>;
  /**
   * Takes out of the page each sentence that names a tool that is off until
   * a person turns it on, or the program that turns it on, for a page that
   * always names it in passing, such as Settings › Updates.
   */
  leaveOutHidden(): Promise<void>;
  /** Drags with the mouse from one point of the window to another, in steps. */
  drag(from: { x: number; y: number }, to: { x: number; y: number }, options?: { steps?: number }): Promise<void>;
}

export interface Shot {
  /**
   * The picture's id, as a page names it in <Shot id="...">: 'launcher', or
   * 'tool:compress-video' for a tool's page.
   */
  id: string;
  window: ShotWindow;
  /** Sample files the steps use, by their names in shots/samples. */
  files?: readonly string[];
  /** Puts the app in the state the picture shows. */
  steps(helpers: ShotHelpers): Promise<void>;
  /** A CSS selector: the picture is cut to this element alone. */
  crop?: string;
  /**
   * The share of pixels that may differ from the picture already taken
   * before it counts as changed and is replaced. 0.003 if left out.
   */
  threshold?: number;
  /**
   * Toolkits the shot needs, such as 'media'. The runner installs the Media
   * toolkit once, before every shot but those of the first start, and the
   * Documents toolkit once, before the first shot that needs it.
   */
  needs?: readonly string[];
  /** Taken while a first start's screens show, before getting past them. */
  firstStart?: boolean;
  /**
   * Taken after all the others, for a picture of what they left behind,
   * such as History.
   */
  last?: boolean;
  /**
   * Taken with the main window wide, 1360 × 800 points, and put back after:
   * for a PDF tool, whose panel of settings then stands beside the page
   * rather than over it.
   */
  wide?: boolean;
  /**
   * Words that would otherwise mark the picture as showing an error, but
   * belong in it, such as a tool's own warning that the page explains.
   */
  allow?: readonly string[];
}

/**
 * What a recipe file exports by default: one shot, or several made from one
 * recipe, such as a picture of every plain tool.
 */
export type ShotFile = Shot | readonly Shot[];
