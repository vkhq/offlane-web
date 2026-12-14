import { copyFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import type { Page } from 'playwright-core';
import type { Shot, ShotHelpers } from './types';

// The tools whose page is worth a picture only once something has been done
// in it: names typed in Batch Rename, a box drawn in Crop PDF, pages marked
// in Delete Pages and Extract Pages, cuts made in Split PDF, pages turned in
// Organize PDF, an arrow and a box on a picture in Mark Up Image, and a
// signature drawn in Sign PDF. Each is opened with its sample, set as its
// page describes, and taken. Batch Rename is run and taken again as well; the
// others ask where to save, or save from their editor, so their result isn't.

/** The nth page of a PDF tool's board, counting from 0. */
const boardPage = (page: Page, index: number) => page.locator('[role="option"][data-page]').nth(index);

/** Waits until the board's pages are drawn, not grey boxes. */
async function pagesDrawn({ page, pause }: ShotHelpers) {
  await page.locator('[role="option"][data-page]').first().waitFor({ timeout: 30_000 });
  await pause(4000);
}

/** Marks pages on a board by pressing them, as marking does in these tools. */
async function markPages(page: Page, indexes: readonly number[]) {
  for (const index of indexes) {
    await boardPage(page, index).click({ timeout: 20_000 });
    await page.waitForTimeout(400);
  }
}

/** The photos Batch Rename renames, as copies, so the samples keep their names. */
const RENAME_FOLDER = 'Photos to rename';
const RENAMED = ['IMG_2041.HEIC', 'IMG_2042.HEIC', 'IMG_2043.HEIC', 'IMG_2044.HEIC', 'Harbour morning.jpg', 'Desk.jpg'];

/**
 * Draws out a PDF tool's panel of settings, which a window of the usual size
 * keeps folded away at its side, so the picture shows what the page says.
 */
async function showPanel({ page, pause }: ShotHelpers) {
  const button = page.locator('button[aria-label="Show Settings"]');
  if ((await button.count()) === 0) return;
  await button.first().click({ timeout: 10_000 });
  await pause(1200);
}

type Editor = {
  tool: string;
  files: readonly string[];
  /** Readies its files, before the tool is opened with them. */
  before?(helpers: ShotHelpers): Promise<void>;
  /** Words that show once the tool has its file. */
  ready: string;
  set(helpers: ShotHelpers): Promise<void>;
  /** Whether it is run and pictured again with its result. */
  result: boolean;
};

const EDITORS: Editor[] = [
  {
    // Format chosen, with Holiday as the name and the new names listed. It
    // is given copies of the photos, made afresh each time, since running it
    // renames the files themselves.
    tool: 'batch-rename',
    files: RENAMED.map((name) => `${RENAME_FOLDER}/${name}`),
    async before({ sample }) {
      const folder = sample(RENAME_FOLDER);
      await rm(folder, { recursive: true, force: true });
      await mkdir(folder, { recursive: true });
      for (const name of RENAMED) await copyFile(sample(name), path.join(folder, name));
    },
    ready: 'IMG_2041',
    async set({ page, press, pause }) {
      await press('Format', { exact: true });
      await pause(800);
      await page.getByLabel('Custom Format').first().fill('Holiday', { timeout: 20_000 });
      // Out of the field, whose ring would draw the eye.
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await pause(1500);
    },
    result: true,
  },
  {
    // A box drawn in from every edge, the margins outside it dimmed: the
    // pages lie on each other, and the box over them is narrowed by its corners.
    tool: 'crop-pdf',
    files: ['Harbour handbook.pdf'],
    ready: 'laid on each other',
    async set({ page, drag, pause }) {
      // The box starts round the whole page; its corners' grips are dragged
      // in, the top left one down and right, the bottom right one up and left.
      const grip = (name: string) => page.locator(`[aria-roledescription="box"] [data-grip="${name}"]`).first();
      await grip('nw').waitFor({ timeout: 30_000 });
      await pause(3000);
      const middle = async (name: string) => {
        const box = await grip(name).boundingBox();
        if (!box) throw new Error('The crop box’s corners aren’t shown.');
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      };
      const nw = await middle('nw');
      const se = await middle('se');
      const width = se.x - nw.x;
      const height = se.y - nw.y;
      await drag(nw, { x: nw.x + width * 0.08, y: nw.y + height * 0.07 }, { steps: 20 });
      await pause(600);
      const corner = await middle('se');
      await drag(corner, { x: corner.x - width * 0.08, y: corner.y - height * 0.1 }, { steps: 20 });
      await pause(1500);
    },
    result: false,
  },
  {
    // Three pages marked to go.
    tool: 'delete-pages',
    files: ['Harbour handbook.pdf'],
    ready: 'Harbour handbook',
    async set(helpers) {
      await pagesDrawn(helpers);
      await markPages(helpers.page, [2, 3, 4]);
      await helpers.waitFor('Delete 3 Pages');
      await helpers.pause(1500);
    },
    result: false,
  },
  {
    // Four pages marked to be taken out.
    tool: 'extract-pages',
    files: ['Harbour handbook.pdf'],
    ready: 'Harbour handbook',
    async set(helpers) {
      await pagesDrawn(helpers);
      await markPages(helpers.page, [1, 2, 3, 4]);
      await helpers.waitFor('Extract 4 Pages');
      await helpers.pause(1500);
    },
    result: false,
  },
  {
    // Two cuts, before pages 5 and 9, which make three parts.
    tool: 'split-pdf',
    files: ['Harbour handbook.pdf'],
    ready: 'Harbour handbook',
    async set(helpers) {
      await pagesDrawn(helpers);
      for (const index of [4, 8]) {
        await boardPage(helpers.page, index).click({ timeout: 20_000 });
        await helpers.page.keyboard.press('k');
        await helpers.pause(800);
      }
      await helpers.waitFor('Split into 3 PDFs');
      await helpers.pause(1500);
    },
    result: false,
  },
  {
    // Two pages chosen and turned to the right.
    tool: 'organize-pdf',
    files: ['Harbour handbook.pdf'],
    ready: 'Harbour handbook',
    async set(helpers) {
      await pagesDrawn(helpers);
      await boardPage(helpers.page, 2).click({ timeout: 20_000 });
      await boardPage(helpers.page, 3).click({ modifiers: ['Meta'], timeout: 20_000 });
      await helpers.pause(500);
      // R turns the pages chosen to the right, as Turn Right in the panel does.
      await helpers.page.keyboard.press('r');
      await helpers.pause(1500);
    },
    result: false,
  },
  {
    // A box round the cup of coffee on the desk, and an arrow pointing at it.
    tool: 'mark-up-image',
    files: ['Desk.jpg'],
    ready: 'Desk',
    async set({ page, press, drag, pause }) {
      const picture = page.locator('[aria-roledescription="picture"] img').first();
      await picture.waitFor({ timeout: 30_000 });
      await pause(1500);
      const box = await picture.boundingBox();
      if (!box) throw new Error('The picture to mark up isn’t shown.');
      const at = (x: number, y: number) => ({ x: box.x + box.width * x, y: box.y + box.height * y });
      await press('Box', { exact: true });
      await drag(at(0.74, 0.58), at(0.97, 0.93));
      await page.keyboard.press('Escape');
      await press('Arrow', { exact: true });
      await drag(at(0.36, 0.42), at(0.72, 0.7));
      await page.keyboard.press('Escape');
      await pause(1200);
    },
    result: false,
  },
  {
    // A signature drawn on the pad of New Signature, over the lease.
    tool: 'sign-pdf',
    files: ['Lease 2026.pdf'],
    ready: 'Lease 2026',
    async set(helpers) {
      const { page, press, pause, waitFor } = helpers;
      await pause(3000);
      // New Signature is in the panel, folded away in a window of this size.
      await showPanel(helpers);
      await press('New Signature', { exact: true });
      await waitFor('Add Signature');
      // Drawn, as with a finger on the trackpad: a looping line across the
      // pad, in one stroke.
      const pad = page.locator('[role="tabpanel"] canvas').first();
      await pad.waitFor({ timeout: 20_000 });
      const area = await pad.boundingBox();
      if (!area) throw new Error('The signature pad isn’t shown.');
      // Loops, as joined-up writing makes: the pen runs back on itself
      // where the sideways swing outpaces the drift to the right.
      const points = Array.from({ length: 240 }, (_, i) => {
        const t = i / 239;
        return {
          x: area.x + area.width * (0.14 + 0.7 * t + 0.035 * Math.sin(t * 34)),
          y: area.y + area.height * (0.5 - 0.16 * Math.cos(t * 34) * (1 - 0.4 * t)),
        };
      });
      await page.mouse.move(points[0].x, points[0].y);
      await page.mouse.down();
      for (const point of points.slice(1)) await page.mouse.move(point.x, point.y);
      await page.mouse.up();
      await pause(800);
      // The signature is pictured drawn, before Add Signature: on the Macs
      // the pictures are taken on, adding one is refused with “This
      // signature can’t be kept”, whether it is kept or not.
    },
    result: false,
  },
];

/**
 * The PDF tools, taken in a wide window, where their panel of settings
 * stands beside the page instead of over it.
 */
const PDF_TOOLS = new Set(['crop-pdf', 'delete-pages', 'extract-pages', 'split-pdf', 'organize-pdf', 'sign-pdf']);

const shots: Shot[] = EDITORS.flatMap((editor) => {
  const wide = PDF_TOOLS.has(editor.tool);
  const ready = async (helpers: ShotHelpers) => {
    await editor.before?.(helpers);
    await helpers.openTool(editor.tool, editor.files);
    await helpers.waitFor(editor.ready);
    await editor.set(helpers);
  };
  const page: Shot = {
    id: `tool:${editor.tool}`,
    window: 'main',
    wide,
    files: editor.files,
    async steps(helpers) {
      await ready(helpers);
      await showPanel(helpers);
    },
  };
  if (!editor.result) return [page];
  return [
    page,
    {
      id: `tool:${editor.tool}-result`,
      window: 'main',
      wide,
      files: editor.files,
      async steps(helpers) {
        await ready(helpers);
        await helpers.runTool();
        await helpers.pause(1000);
      },
    },
  ];
});

export default shots;
