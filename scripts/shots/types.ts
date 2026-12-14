// The shape of a shot: one screenshot for the docs, taken from the released
// app by scripts/shots/run.ts. A shot is written in shots/<id>.ts, and
// shots/README.md explains how to write one. Nothing here is needed at run
// time, so a shot file imports it with `import type` only.

/** Which window a shot is taken from. */
export type ShotWindow =
  /** The main window, with its window buttons and round corners drawn on. */
  | 'main'
  /** The launcher, on its own dark background with round corners. */
  | 'launcher'
  /** The whole screen, as macOS shows it. */
  | 'screen';

/**
 * Things a picture is refused for unless the shot allows them: an error
 * message, a spinner or progress bar, or a page asking for a toolkit that
 * isn't installed.
 */
export type Allowance = 'error' | 'busy' | 'install';

/** How long to wait, in milliseconds, or the default when left out. */
export interface WaitOptions {
  timeout?: number;
}

/** The small helpers a shot's steps are given. */
export interface Helpers {
  /**
   * Opens a tool in the main window with sample files in it, by the tool's
   * id (compress-video) and the files' names in shots/samples.
   */
  openTool(tool: string, files?: readonly string[]): Promise<void>;
  /** Opens Settings at one of its groups, such as launcher or toolkits. */
  openSettings(group: string): Promise<void>;
  /** Opens an offlane:// link, such as offlane://history. */
  openLink(link: string): Promise<void>;
  /** Shows the launcher, empty, as it opens. */
  openLauncher(): Promise<void>;
  /**
   * Runs a launcher command by typing its name in the launcher and pressing
   * Return, or opens a tool's page. The id may leave out its kind:
   * clipboard-history is command:clipboard-history, and a tool's id is
   * tool:<id>.
   */
  run(id: string): Promise<void>;
  /**
   * Presses the button, link, tab or row whose visible words (or label)
   * are these, ignoring case; an exact match is preferred to one that only
   * starts with the words. Throws if there is none.
   */
  press(words: string | RegExp, options?: WaitOptions): Promise<void>;
  /** Turns a switch or tick box, found by the words beside it, on or off. */
  turn(words: string | RegExp, on: boolean): Promise<void>;
  /**
   * Types into the launcher's search field, replacing what is there; or,
   * with `field`, into the main window's field with that label or
   * placeholder.
   */
  type(text: string, field?: string | RegExp): Promise<void>;
  /** Presses keys in the window the shot is of, such as 'Meta+K' or 'Enter'. */
  keys(combo: string): Promise<void>;
  /** Waits until these words are shown. */
  waitFor(words: string | RegExp, options?: WaitOptions): Promise<void>;
  /** Waits until these words are no longer shown. */
  waitGone(words: string | RegExp, options?: WaitOptions): Promise<void>;
  /** Waits this many milliseconds; better to wait for words where there are any. */
  wait(ms: number): Promise<void>;
  /** Scrolls the heading or line with these words to the top of what holds it. */
  scrollTo(words: string | RegExp): Promise<void>;
  /** Whether these words are shown now. */
  shows(words: string | RegExp): Promise<boolean>;
  /** Copies text, or a sample picture by its name, to the clipboard. */
  copy(what: { text: string } | { picture: string }): Promise<void>;
  /** The absolute path of a sample file, for links that need one. */
  sample(name: string): string;
}

export interface Shot {
  /**
   * The picture's id, used in <Shot id="..."> on a page: lower case words
   * joined by hyphens, such as clipboard-history or compress-video-result.
   */
  id: string;
  window: ShotWindow;
  /**
   * Sample files the shot needs, by their names in shots/samples. They are
   * copied to a folder of their own before the app starts.
   */
  files?: readonly string[];
  /**
   * Toolkits the shot needs, as tools' `needs` name them (media). They are
   * installed once, before the first shot that needs them.
   */
  needs?: readonly string[];
  /** What to do before the picture is taken. The window starts at Home. */
  steps?: (helpers: Helpers) => Promise<void>;
  /**
   * A CSS selector: the picture is cut to the first element it matches,
   * and is then left without a window frame.
   */
  crop?: string;
  /**
   * The share of pixels (0 to 1) that may differ from the picture already
   * kept before it counts as changed. Two pictures of the same screen
   * always differ a little. The default is 0.004.
   */
  threshold?: number;
  /** Things the picture may show without being refused. */
  allow?: readonly Allowance[];
  /**
   * When to take it: shots are taken from the lowest order to the highest,
   * and by id within one order. The default is 0; History, which lists
   * what the tools did, has 1 so it is taken after them.
   */
  order?: number;
  /**
   * Taken as the app first starts, before its first screens are passed:
   * for a picture of one of those screens. Its steps may not open
   * anything else.
   */
  start?: boolean;
  /** Why the shot is left out on the runner, when it is; it is then skipped. */
  skip?: string;
}

/** What a shot file exports by default: one shot, or a list of them. */
export type ShotFile = Shot | readonly Shot[];
