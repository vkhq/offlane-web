// What becomes of a page's raw capture before it is kept: the window's own
// frame drawn round it, a WebP small enough to serve, and a comparison with
// the picture already taken, so a picture that looks the same is left alone.

import { createHash } from 'node:crypto';
import sharp from 'sharp';

/** Pictures are taken at twice their size in points, for Retina screens. */
export const SCALE = 2;

/** The largest a kept picture should be, in bytes. */
export const TARGET_BYTES = 120 * 1024;

/** How far apart two channels of a pixel may be and still count as the same. */
const CHANNEL_TOLERANCE = 24;

/**
 * The file a picture is kept in: its id, with a colon (which not every
 * system allows in a file name) made a dash, and a hash of its bytes, so
 * that a new picture never comes from a browser's old copy.
 * @param {string} id
 * @param {Buffer} bytes
 */
export function fileName(id, bytes) {
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 10);
  return `${id.replaceAll(':', '-')}.${hash}.webp`;
}

/**
 * The main window as macOS draws it: its corners rounded, the outside left
 * clear, and the three window buttons where macOS puts them, which the
 * page's own capture leaves out. The buttons are 12 points across, 20 apart,
 * centred in the 40-point tab bar 20 points from the left edge.
 * @param {Buffer} png the page's capture, at twice its size in points
 */
export async function frameMain(png) {
  const { width, height } = await sharp(png).metadata();
  const s = SCALE;
  const radius = 10 * s;
  const colours = [
    ['#ff5f57', '#e14640'],
    ['#febc2e', '#dfa023'],
    ['#28c840', '#1aab29'],
  ];
  const buttons = colours
    .map(
      ([fill, edge], i) =>
        `<circle cx="${(26 + i * 20) * s}" cy="${20 * s}" r="${6 * s - 0.5}" fill="${fill}" stroke="${edge}" stroke-width="1"/>`,
    )
    .join('');
  const overlay = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${buttons}` +
      `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${radius}" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="1"/></svg>`,
  );
  return round(await sharp(png).composite([{ input: overlay }]).png().toBuffer(), width, height, radius);
}

/**
 * The launcher as it shows on screen: rounded corners 26.5 points across,
 * with the thin light edge macOS draws round it.
 * @param {Buffer} png
 */
export async function frameLauncher(png) {
  const { width, height } = await sharp(png).metadata();
  // The page is see-through where macOS blurs what is behind the launcher.
  // On this backing it shows the colour the screen does there.
  const backed = await sharp(png).flatten({ background: '#252525' }).png().toBuffer();
  const radius = 26.5 * SCALE;
  const edge = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${radius - 1}" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="2"/></svg>`,
  );
  return round(await sharp(backed).composite([{ input: edge }]).png().toBuffer(), width, height, radius);
}

/**
 * Cuts the corners round, leaving them clear.
 * @param {Buffer} png
 * @param {number} width
 * @param {number} height
 * @param {number} radius
 */
async function round(png, width, height, radius) {
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${radius}" fill="#fff"/></svg>`,
  );
  return sharp(png).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
}

/**
 * A WebP of the picture, at the best quality that stays under the target
 * size; the lowest quality tried is kept even if it is still larger.
 * @param {Buffer} png
 */
export async function toWebp(png) {
  let bytes = Buffer.alloc(0);
  for (const quality of [86, 80, 74, 68, 62, 56]) {
    bytes = await sharp(png).webp({ quality, alphaQuality: 90, effort: 6, smartSubsample: true }).toBuffer();
    if (bytes.length <= TARGET_BYTES) break;
  }
  return bytes;
}

/**
 * The share of pixels that differ between two pictures, from 0 to 1; 1 if
 * they are not the same size.
 * @param {Buffer} a an image file of any kind sharp reads
 * @param {Buffer} b
 */
export async function difference(a, b) {
  const [first, second] = await Promise.all(
    [a, b].map((image) => sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true })),
  );
  if (first.info.width !== second.info.width || first.info.height !== second.info.height) return 1;
  let differing = 0;
  const pixels = first.info.width * first.info.height;
  for (let i = 0; i < pixels * 4; i += 4) {
    for (let c = 0; c < 4; c++) {
      if (Math.abs(first.data[i + c] - second.data[i + c]) > CHANNEL_TOLERANCE) {
        differing++;
        break;
      }
    }
  }
  return differing / pixels;
}

/**
 * One picture of many small ones, for reading a run at a glance.
 * @param {{ id: string, png: Buffer }[]} pictures
 */
export async function contactSheet(pictures) {
  const cell = { width: 400, height: 300, label: 28 };
  const columns = 4;
  const rows = Math.max(1, Math.ceil(pictures.length / columns));
  const tiles = await Promise.all(
    pictures.map(async ({ id, png }, i) => {
      const thumb = await sharp(png)
        .resize({ width: cell.width - 16, height: cell.height - cell.label - 16, fit: 'inside' })
        .png()
        .toBuffer();
      const label = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${cell.width}" height="${cell.label}"><text x="8" y="19" font-family="Helvetica" font-size="15" fill="#222">${escapeXml(id)}</text></svg>`,
      );
      const x = (i % columns) * cell.width;
      const y = Math.floor(i / columns) * cell.height;
      return [
        { input: thumb, left: x + 8, top: y + 8 },
        { input: label, left: x, top: y + cell.height - cell.label },
      ];
    }),
  );
  return sharp({
    create: { width: columns * cell.width, height: rows * cell.height, channels: 4, background: '#f4f4f4' },
  })
    .composite(tiles.flat())
    .png()
    .toBuffer();
}

/** @param {string} text */
function escapeXml(text) {
  return text.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
}
