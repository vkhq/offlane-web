import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { readHidden, readProgramNames } from './hidden.mjs';
import { difference, fileName, frameLauncher, frameMain, toWebp } from './picture.mjs';

/** A plain picture of one colour. */
function plain(width, height, background) {
  return sharp({ create: { width, height, channels: 4, background } }).png().toBuffer();
}

describe('fileName', () => {
  it('makes a colon a dash and adds a hash of the bytes', () => {
    expect(fileName('tool:compress-video', Buffer.from('a'))).toMatch(/^tool-compress-video\.[0-9a-f]{10}\.webp$/);
  });

  it('gives other bytes another name', () => {
    expect(fileName('launcher', Buffer.from('a'))).not.toBe(fileName('launcher', Buffer.from('b')));
  });
});

describe('difference', () => {
  it('is nothing for the same picture', async () => {
    const picture = await plain(40, 30, '#336699');
    expect(await difference(picture, picture)).toBe(0);
  });

  it('counts pixels that differ by more than a little', async () => {
    const before = await plain(10, 10, '#000000');
    const after = await sharp(before)
      .composite([{ input: await plain(5, 10, '#ffffff'), left: 0, top: 0 }])
      .png()
      .toBuffer();
    expect(await difference(before, after)).toBe(0.5);
  });

  it('leaves out a pixel that differs by a shade', async () => {
    expect(await difference(await plain(8, 8, '#101010'), await plain(8, 8, '#121212'))).toBe(0);
  });

  it('is all of it for pictures of other sizes', async () => {
    expect(await difference(await plain(8, 8, '#000'), await plain(9, 8, '#000'))).toBe(1);
  });
});

describe('frames', () => {
  it('leaves the main window’s corners clear and its middle as it was', async () => {
    const framed = await frameMain(await plain(200, 120, '#ffffff'));
    const { data, info } = await sharp(framed).raw().toBuffer({ resolveWithObject: true });
    expect(data[3]).toBe(0);
    const middle = (60 * info.width + 150) * 4;
    expect([...data.subarray(middle, middle + 4)]).toEqual([255, 255, 255, 255]);
  });

  it('puts the launcher on its backing, so a see-through page comes out opaque', async () => {
    const framed = await frameLauncher(await plain(200, 120, { r: 12, g: 12, b: 12, alpha: 0.6 }));
    const { data, info } = await sharp(framed).raw().toBuffer({ resolveWithObject: true });
    const middle = (60 * info.width + 100) * 4;
    expect(data[middle + 3]).toBe(255);
    expect(Math.abs(data[middle] - 0x16)).toBeLessThanOrEqual(1);
  });
});

describe('toWebp', () => {
  it('makes a WebP', async () => {
    const bytes = await toWebp(await plain(64, 64, '#c95f6b'));
    expect((await sharp(bytes).metadata()).format).toBe('webp');
  });
});

describe('readHidden', () => {
  it('lists only the tools whose manifest has enabledBy', async () => {
    const tools = await mkdtemp(path.join(tmpdir(), 'tools-'));
    const write = async (kind, id, extra) => {
      await mkdir(path.join(tools, kind, id), { recursive: true });
      await writeFile(
        path.join(tools, kind, id, 'manifest.ts'),
        `export default defineTool({\n  id: '${id}',\n  name: 'Name of ${id}',\n${extra}});\n`,
      );
    };
    await write('video', 'shown-tool', '');
    await write('video', 'off-tool', "  enabledBy: 'helper',\n");
    expect(await readHidden(tools)).toEqual([{ id: 'off-tool', name: 'Name of off-tool', needs: 'helper' }]);
  });
});

describe('readProgramNames', () => {
  it('reads each program’s name by its id', async () => {
    const folder = await mkdtemp(path.join(tmpdir(), 'shared-'));
    const file = path.join(folder, 'externalTools.ts');
    await writeFile(file, "export const externalToolNames: Record<Id, string> = {\n  helper: 'the-helper',\n};\n");
    expect(await readProgramNames(file)).toEqual({ helper: 'the-helper' });
  });
});
