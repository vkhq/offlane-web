import sharp, { type OverlayOptions } from 'sharp';
import type { Page } from './cdp.ts';

// Taking a page's picture at twice its size, putting the window's frame
// round it, and writing it as WebP. Sizes here are in points (CSS pixels);
// the pictures have two pixels to the point.

const SCALE = 2;

/**
 * What is behind the launcher's page, opaque, which gives the colour the
 * screen shows through its see-through layers.
 */
const LAUNCHER_BACKGROUND = { r: 0x25, g: 0x25, b: 0x25, a: 1 };
const LAUNCHER_BACKGROUND_HEX = '#252525';

/** Round corners: the main window's and the launcher's, in points. */
const MAIN_RADIUS = 16;
const LAUNCHER_RADIUS = 26.5;

/** Where the main window's buttons sit in its tab bar, in points. */
const BUTTONS = { left: 20, top: 20, gap: 20, size: 12 };

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Takes a page's picture at twice its size, or of one part of it. The
 * launcher's page is see-through where macOS blurs what is behind it, so
 * it is given an opaque background for its picture.
 */
export async function capture(page: Page, options: { opaque?: boolean; clip?: Rect } = {}): Promise<Buffer> {
  const { width, height } = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }), null);
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: SCALE, mobile: false });
  if (options.opaque) await page.send('Emulation.setDefaultBackgroundColorOverride', { color: LAUNCHER_BACKGROUND });
  try {
    // A moment for the page to draw again at the new scale.
    await new Promise((resolve) => setTimeout(resolve, 400));
    const clip = options.clip ? { ...options.clip, scale: 1 } : undefined;
    const { data } = await page.send<{ data: string }>('Page.captureScreenshot', { format: 'png', clip }, 60_000);
    return Buffer.from(data, 'base64');
  } finally {
    if (options.opaque) await page.send('Emulation.setDefaultBackgroundColorOverride', {});
    await page.send('Emulation.clearDeviceMetricsOverride');
  }
}

/** A rounded rectangle the size of the picture, to cut its corners with. */
function roundedMask(width: number, height: number, radius: number): Buffer {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${radius}" fill="#fff"/></svg>`,
  );
}

/** A thin edge just inside the rounded corners. */
function edge(width: number, height: number, radius: number, colour: string): Buffer {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${radius - 0.5}" fill="none" stroke="${colour}" stroke-width="1"/></svg>`,
  );
}

/** The close, minimise and zoom buttons, as macOS draws them in a window that has focus. */
function windowButtons(width: number, height: number): Buffer {
  const colours = [
    ['#ff5f57', '#e0443e'],
    ['#febc2e', '#dea123'],
    ['#28c840', '#1aab29'],
  ];
  const r = (BUTTONS.size / 2) * SCALE;
  const circles = colours
    .map(([fill, stroke], index) => {
      const cx = (BUTTONS.left + index * BUTTONS.gap) * SCALE;
      const cy = BUTTONS.top * SCALE;
      return `<circle cx="${cx}" cy="${cy}" r="${r - 0.5}" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`;
    })
    .join('');
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${circles}</svg>`);
}

/**
 * Puts a window's frame on its page's picture: the main window gets its
 * buttons and round corners, and the launcher round corners with a thin
 * light edge. Outside the corners is left transparent.
 */
export async function frame(png: Buffer, window: 'main' | 'launcher'): Promise<Buffer> {
  const { width = 0, height = 0 } = await sharp(png).metadata();
  const radius = (window === 'main' ? MAIN_RADIUS : LAUNCHER_RADIUS) * SCALE;
  const layers: OverlayOptions[] = [];
  if (window === 'main') {
    layers.push({ input: windowButtons(width, height) });
    layers.push({ input: edge(width, height, radius, 'rgba(0,0,0,0.12)') });
  } else {
    layers.push({ input: edge(width, height, radius, 'rgba(255,255,255,0.16)') });
  }
  layers.push({ input: roundedMask(width, height, radius), blend: 'dest-in' });
  // The launcher's page paints its own see-through layer over whatever
  // background the picture is taken with, so it is laid on that background
  // here, before its corners are cut.
  const base = window === 'launcher' ? await sharp(png).flatten({ background: LAUNCHER_BACKGROUND_HEX }).png().toBuffer() : png;
  return sharp(base).ensureAlpha().composite(layers).png().toBuffer();
}

/**
 * Writes a picture as WebP, as small as it can be while still sharp: the
 * quality is lowered a step at a time while the file is over the size
 * aimed for.
 */
export async function toWebp(png: Buffer, aim = 120 * 1024): Promise<Buffer> {
  let best: Buffer | undefined;
  for (const quality of [86, 80, 74, 68, 62]) {
    const webp = await sharp(png).webp({ quality, alphaQuality: 90, effort: 6, smartSubsample: true }).toBuffer();
    best = webp;
    if (webp.length <= aim) break;
  }
  return best!;
}

/** Points, from a picture's pixels. */
export async function sizeInPoints(picture: Buffer): Promise<{ width: number; height: number }> {
  const { width = 0, height = 0 } = await sharp(picture).metadata();
  return { width: Math.round(width / SCALE), height: Math.round(height / SCALE) };
}

/**
 * The share of pixels that visibly differ between two pictures: 1 when
 * their sizes differ. A pixel counts as different when any of its
 * channels moved by more than a small step, so the noise between two
 * pictures of the same screen doesn't count.
 */
export async function difference(a: Buffer, b: Buffer): Promise<number> {
  const [left, right] = await Promise.all(
    [a, b].map((picture) => sharp(picture).ensureAlpha().raw().toBuffer({ resolveWithObject: true })),
  );
  if (left.info.width !== right.info.width || left.info.height !== right.info.height) return 1;
  let differing = 0;
  const pixels = left.info.width * left.info.height;
  for (let i = 0; i < left.data.length; i += 4) {
    if (
      Math.abs(left.data[i] - right.data[i]) > 24 ||
      Math.abs(left.data[i + 1] - right.data[i + 1]) > 24 ||
      Math.abs(left.data[i + 2] - right.data[i + 2]) > 24 ||
      Math.abs(left.data[i + 3] - right.data[i + 3]) > 24
    ) {
      differing++;
    }
  }
  return differing / pixels;
}

/**
 * A sheet of small copies of pictures with their ids beneath, to look over
 * a run at a glance.
 */
export async function contactSheet(pictures: { id: string; picture: Buffer }[]): Promise<Buffer | null> {
  if (pictures.length === 0) return null;
  const cell = { width: 360, height: 260, label: 28, gap: 16 };
  const columns = Math.min(5, pictures.length);
  const rows = Math.ceil(pictures.length / columns);
  const width = columns * (cell.width + cell.gap) + cell.gap;
  const height = rows * (cell.height + cell.label + cell.gap) + cell.gap;
  const layers: OverlayOptions[] = [];
  for (const [index, { id, picture }] of pictures.entries()) {
    const left = cell.gap + (index % columns) * (cell.width + cell.gap);
    const top = cell.gap + Math.floor(index / columns) * (cell.height + cell.label + cell.gap);
    const small = await sharp(picture).resize(cell.width, cell.height, { fit: 'inside' }).png().toBuffer();
    layers.push({ input: small, left, top });
    const label = id.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    layers.push({
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${cell.width}" height="${cell.label}"><text x="0" y="20" font-family="Helvetica, Arial, sans-serif" font-size="16" fill="#333">${label}</text></svg>`,
      ),
      left,
      top: top + cell.height,
    });
  }
  return sharp({ create: { width, height, channels: 3, background: '#e9e9ec' } })
    .composite(layers)
    .jpeg({ quality: 80 })
    .toBuffer();
}
