import features from '../content/features.json' with { type: 'json' };
import type { Page } from 'playwright-core';
import type { Shot, ShotHelpers } from './types';

// The plain tools, all from one recipe: for each, its page with sample files
// added (tool:<id>), and, where it finishes on the Mac that takes them, the
// page once it has run (tool:<id>-result). A tool with an editor of its own,
// or that needs more than files to run, has its own recipe instead, named in
// OWN_RECIPE below.

/**
 * The sample files each tool is opened with, from shots/samples. The HEIC
 * photos, the spoken clip and the Invoices folder are made on the Mac as the
 * run starts (see scripts/shots/run.mjs).
 */
const SAMPLES: Record<string, readonly string[]> = {
  // Images
  'add-backdrop': ['Blue mug.jpg'],
  'compress-images': ['Harbour morning.jpg', 'Hills at dusk.jpg', 'Desk.jpg'],
  'convert-images': ['IMG_2041.HEIC', 'IMG_2042.HEIC', 'IMG_2043.HEIC', 'IMG_2044.HEIC'],
  'mark-up-image': ['Desk.jpg'],
  'remove-background': ['Blue mug.jpg'],
  'remove-metadata': ['Harbour morning.jpg', 'Desk.jpg'],
  'resize-images': ['Harbour morning.jpg', 'Hills at dusk.jpg'],
  'rotate-images': ['Harbour morning.jpg', 'Hills at dusk.jpg', 'Desk.jpg'],
  // PDF
  'add-page-numbers': ['Harbour handbook.pdf'],
  'add-password': ['Invoice 0142.pdf'],
  'add-watermark': ['Quarterly report.pdf'],
  'compress-pdf': ['Quarterly report.pdf'],
  'crop-pdf': ['Harbour handbook.pdf'],
  'delete-pages': ['Harbour handbook.pdf'],
  'extract-pages': ['Harbour handbook.pdf'],
  'images-to-pdf': ['Harbour morning.jpg', 'Hills at dusk.jpg', 'Desk.jpg', 'Blue mug.jpg'],
  'merge-pdfs': ['Invoice 0142.pdf', 'Lease 2026.pdf', 'Quarterly report.pdf'],
  'organize-pdf': ['Harbour handbook.pdf'],
  'pdf-to-images': ['Harbour handbook.pdf'],
  'redact-pdf': ['Lease 2026.pdf'],
  'remove-password': ['Statement March 2026.pdf'],
  'remove-pdf-metadata': ['Invoice 0142.pdf'],
  'sign-pdf': ['Lease 2026.pdf'],
  'split-pdf': ['Harbour handbook.pdf'],
  // Documents
  'convert-pdf': ['Invoice 0142.pdf'],
  'convert-spreadsheet': ['Ferry timetable.csv'],
  'convert-to-pdf': ['Harbour guide.md'],
  // Text
  'extract-text': ['Invoice 0142.pdf'],
  summarize: ['Quarterly report.pdf'],
  translate: ['Lease 2026.pdf'],
  transcribe: ['Voice memo.m4a'],
  // Files
  'batch-rename': ['IMG_2041.HEIC', 'IMG_2042.HEIC', 'IMG_2043.HEIC', 'IMG_2044.HEIC', 'Harbour morning.jpg', 'Desk.jpg'],
  'create-archive': ['Invoices', 'Lease 2026.pdf', 'Quarterly report.pdf'],
  'extract-archive': ['Holiday photos.zip'],
  // Video
  'burn-in-subtitles': ['Harbour walk.mp4', 'Harbour walk.srt'],
  'change-aspect-ratio': ['Harbour walk.mp4'],
  'change-speed': ['Harbour walk.mp4'],
  'compress-video': ['Harbour walk.mp4', 'Hills at dusk.mp4'],
  // A clip as an iPhone saves it, HEVC in a .mov, which MP4 encodes afresh.
  'convert-video': ['Boats in the bay.mov'],
  'crop-video': ['Harbour walk.mp4'],
  'easier-to-follow': ['Harbour walk.mp4'],
  'merge-videos': ['Harbour walk.mp4', 'Hills at dusk.mp4', 'Boats in the bay.mp4'],
  'mute-video': ['Harbour walk.mp4', 'Boats in the bay.mp4'],
  'replace-audio': ['Harbour walk.mp4', 'Quay tune.mp3'],
  'resize-video': ['Harbour walk.mp4'],
  'rotate-video': ['Harbour walk.mp4'],
  'trim-video': ['Harbour walk.mp4'],
  'video-to-gif': ['Hills at dusk.mp4'],
  // Audio
  'clean-up-audio': ['Voice memo.m4a'],
  'convert-audio': ['Quay tune.mp3', 'Voice memo.m4a'],
  'extract-audio': ['Harbour walk.mp4'],
  'trim-audio': ['Quay tune.mp3'],
};

/**
 * Tools taken by a recipe of their own: one that is set before its picture
 * (tool-redact-pdf.ts, tool-editors.ts, tool-cuts.ts,
 * tool-burn-in-subtitles.ts), or that a link can't open with its files
 * (tool-archives-and-record-screen.ts).
 */
const OWN_RECIPE = new Set<string>([
  'redact-pdf',
  'batch-rename',
  'crop-pdf',
  'delete-pages',
  'extract-pages',
  'split-pdf',
  'organize-pdf',
  'mark-up-image',
  'sign-pdf',
  'create-archive',
  'extract-archive',
  'record-screen',
  'cut-by-words',
  'cut-silences',
  'burn-in-subtitles',
]);

/**
 * Tools whose result isn't taken here: a recorder has no file to start
 * from, a password has to be typed before the run, a picture marked up is
 * saved from its editor rather than run, and the others below.
 */
const NO_RESULT = new Set([
  'record-audio',
  'record-screen',
  'remove-password',
  'add-password',
  'mark-up-image',
  // These wait for pages, a box or a signature to be chosen on the page,
  // or ask where to save, before their button does anything.
  'crop-pdf',
  'delete-pages',
  'extract-pages',
  'organize-pdf',
  'sign-pdf',
  'split-pdf',
  'pdf-to-images',
  // Nothing is renamed until a pattern is typed.
  'batch-rename',
  // It does nothing until a sound is chosen, and a run that fails would
  // show in History's picture.
  'easier-to-follow',
]);

/**
 * Tools whose pictures are taken by hand, as shots/by-hand.md says: they
 * need a newer macOS or Apple Intelligence than the Mac that takes them has.
 */
const BY_HAND = new Set(['summarize', 'translate', 'transcribe']);

/** The toolkits the runner installs, of those a tool may need. */
const TOOLKITS = new Set(['media', 'documents']);

/** Pages whose small pictures of each file take a while to draw. */
const SLOW_PAGES = new Set(['images-to-pdf', 'pdf-to-images', 'organize-pdf', 'extract-pages', 'delete-pages', 'split-pdf']);

/** The tools' groups, all of which are taken. */
const GROUPS = new Set(['video', 'audio', 'images', 'pdf', 'documents', 'text', 'files']);

/**
 * Waits until every small picture on a PDF tool's board is drawn: a page's
 * once its picture has loaded, and a photo's in Images to PDF once its
 * sheet holds the photo rather than the grey box it starts as.
 */
async function picturesDrawn(page: Page) {
  await page.waitForFunction(
    () => {
      const pictures = [...document.querySelectorAll<HTMLImageElement>('[data-page] img')];
      return (
        pictures.length > 0 &&
        pictures.every(
          (picture) =>
            picture.complete &&
            picture.naturalWidth > 0 &&
            Number(getComputedStyle(picture).opacity) > 0.5 &&
            (!picture.src.startsWith('data:image/svg') || picture.src.includes('%3Cimage')),
        )
      );
    },
    null,
    { timeout: 60_000, polling: 500 },
  );
}

/**
 * Draws out a PDF tool's panel of settings, which a window of the usual size
 * keeps folded away at its side, so the picture shows what the page says.
 */
async function showPanel(page: Page) {
  const button = page.locator('button[aria-label="Show Settings"]');
  if ((await button.count()) === 0) return;
  await button.first().click({ timeout: 10_000 });
  await page.waitForTimeout(1200);
}

/**
 * Moves a trimming tool's two handles in from the ends of its timeline, so
 * that a part is kept rather than the whole file: each is selected and moved
 * with the arrow keys, a second at a step with ⇧ held, as a person can. The
 * start goes 2 seconds in, and the end 3 seconds back.
 */
async function keepAPart({ page, pause }: ShotHelpers) {
  const handle = (name: string) => page.locator(`[role="slider"][aria-label="${name}"]`).first();
  await handle('Start').waitFor({ timeout: 30_000 });
  await pause(1500);
  const before = await handle('End').getAttribute('aria-valuetext');
  for (const [name, key, steps] of [
    ['Start', 'Shift+ArrowRight', 2],
    ['End', 'Shift+ArrowLeft', 3],
  ] as const) {
    await handle(name).focus();
    for (let i = 0; i < steps; i++) {
      await page.keyboard.press(key);
      await pause(250);
    }
  }
  // Out of the handle, whose ring would draw the eye.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await pause(1200);
  // A video's timeline sits under its picture, below the window's foot:
  // the page is drawn smaller, as its own zoom button does, until it shows.
  const zoomOut = page.locator('button[tabindex="-1"][aria-label="Zoom Out"]').first();
  for (let i = 0; i < 4; i++) {
    const box = await handle('End').boundingBox();
    const height = await page.evaluate(() => window.innerHeight);
    if (!box || box.y + box.height + 40 < height || (await zoomOut.count()) === 0) break;
    await zoomOut.click({ timeout: 10_000 });
    await pause(800);
  }
  if ((await handle('End').getAttribute('aria-valuetext')) === before) throw new Error('The trimming handles didn’t move.');
}

/**
 * Draws Crop Video's box in from the edges of the picture, by dragging its
 * top left corner down and right and its bottom right corner up and left.
 */
async function cropIn({ page, drag, pause }: ShotHelpers) {
  const corner = (name: string) => page.locator(`[role="slider"][aria-label^="${name} corner"]`).first();
  await corner('Top left').waitFor({ timeout: 30_000 });
  await pause(2500);
  const box = page.locator('[role="slider"][aria-label^="Crop box"]').first();
  const before = await box.getAttribute('aria-valuetext');
  const middle = async (name: string) => {
    const found = await corner(name).boundingBox();
    if (!found) throw new Error('The crop box’s corners aren’t shown.');
    return { x: found.x + found.width / 2, y: found.y + found.height / 2 };
  };
  const nw = await middle('Top left');
  const se = await middle('Bottom right');
  const width = se.x - nw.x;
  const height = se.y - nw.y;
  await drag(nw, { x: nw.x + width * 0.15, y: nw.y + height * 0.12 }, { steps: 20 });
  const moved = await middle('Bottom right');
  await drag(moved, { x: moved.x - width * 0.15, y: moved.y - height * 0.12 }, { steps: 20 });
  await pause(1500);
  if ((await box.getAttribute('aria-valuetext')) === before) throw new Error('The crop box didn’t move.');
}

/**
 * Chooses Quay tune.mp3 as Replace Audio's new sound: from the Audio
 * option's menu, by its own file input, or through the Open dialog it shows.
 */
async function chooseTune(helpers: ShotHelpers) {
  const { page, pick, choose, answerOpenDialog, waitFor, pause } = helpers;
  const tune = 'Quay tune.mp3';
  const input = 'input[type="file"][accept*="audio"], input[type="file"][accept*="mp3"]';
  if ((await page.locator(input).count()) > 0) {
    await choose(input, [tune]);
  } else {
    await pick('Audio', 'Choose…').catch(async () => {
      // A menu without that line: the Open dialog may be up already.
      await page.keyboard.press('Escape').catch(() => {});
    });
    if ((await page.locator(input).count()) > 0) await choose(input, [tune]);
    else await answerOpenDialog(tune);
  }
  await waitFor('Quay tune');
  await pause(1500);
}

/** Waits for Remove Background's preview of the photo with its background gone. */
async function previewDrawn({ page, pause }: ShotHelpers) {
  const preview = page.locator('[role="group"][aria-label*="before and after"]').first();
  await preview.waitFor({ timeout: 30_000 });
  const deadline = Date.now() + 90_000;
  for (;;) {
    const state = await preview.evaluate((element) => ({
      busy: element.getAttribute('aria-busy') === 'true',
      said: (element.querySelector('[role="status"]') as HTMLElement | null)?.innerText.trim() ?? '',
      drawn: [...element.querySelectorAll('img, canvas')].some((picture) => picture.getBoundingClientRect().width > 120),
    }));
    if (state.drawn && !state.busy) break;
    if (state.said && !state.busy) throw new Error(`The preview says “${state.said}”.`);
    if (Date.now() > deadline) throw new Error('The preview wasn’t drawn in time.');
    await pause(1000);
  }
  await preview.scrollIntoViewIfNeeded();
  await pause(1500);
}

/**
 * What is set on a tool's page before its picture, and before it runs, so
 * that it does something worth showing: a part kept, a turn, a shape, a box,
 * a sound, a smaller size.
 */
const SET: Record<string, (helpers: ShotHelpers) => Promise<void>> = {
  'trim-video': keepAPart,
  'trim-audio': keepAPart,
  'rotate-video': ({ pick }) => pick('Rotate', '90° Right'),
  'change-aspect-ratio': ({ pick }) => pick('Aspect Ratio', '9:16 Vertical'),
  'crop-video': cropIn,
  'replace-audio': chooseTune,
  'resize-video': ({ pick }) => pick('Size', '1280 × 720'),
  'remove-background': previewDrawn,
};

function name(file: string) {
  return file.replace(/\.[^.]+$/, '');
}

const shots: Shot[] = [];
for (const feature of features.features) {
  if (feature.kind !== 'tool' || !feature.group || !GROUPS.has(feature.group)) continue;
  const id = feature.id.slice('tool:'.length);
  if (OWN_RECIPE.has(id) || BY_HAND.has(id)) continue;
  const files = SAMPLES[id] ?? [];
  // The Media toolkit is installed before the first shot, and the Documents
  // toolkit before the first shot that needs it.
  const needs = 'needs' in feature ? (feature.needs ?? []).filter((toolkit) => TOOLKITS.has(toolkit)) : [];
  // A PDF tool is taken in a wide window, where its panel of settings
  // stands beside the page instead of over it.
  const wide = feature.group === 'pdf';
  shots.push({
    id: `tool:${id}`,
    window: 'main',
    files,
    needs,
    wide,
    async steps(helpers) {
      const { page, openTool, waitFor, pause } = helpers;
      await openTool(id, files);
      if (files[0]) await waitFor(name(files[0]));
      if (SLOW_PAGES.has(id)) await picturesDrawn(page);
      await SET[id]?.(helpers);
      await showPanel(page);
      await pause(1500);
    },
  });
  if (NO_RESULT.has(id) || files.length === 0) continue;
  shots.push({
    id: `tool:${id}-result`,
    window: 'main',
    files,
    needs,
    wide,
    async steps(helpers) {
      const { openTool, waitFor, runTool, pause } = helpers;
      await openTool(id, files);
      if (files[0]) await waitFor(name(files[0]));
      // Remove Background's preview needn't be waited for before it runs.
      if (id !== 'remove-background') await SET[id]?.(helpers);
      await runTool();
      await pause(1000);
    },
  });
}

export default shots;
