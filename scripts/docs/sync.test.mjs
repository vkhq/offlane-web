import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { featureHash } from './files.mjs';
import { coreFromFile, corePin, fileFromTgz, main, mergeFeatures } from './sync.mjs';

/** A .tgz holding the given files, as npm packs one. */
function tgz(files) {
  const blocks = [];
  for (const [name, text] of Object.entries(files)) {
    const body = Buffer.from(text);
    const header = Buffer.alloc(512);
    header.write(name, 0);
    header.write('0000644\0', 100);
    header.write(`${body.length.toString(8).padStart(11, '0')}\0`, 124);
    header.write('0', 156);
    header.write('ustar\0', 257);
    blocks.push(header, body, Buffer.alloc((512 - (body.length % 512)) % 512));
  }
  return gzipSync(Buffer.concat([...blocks, Buffer.alloc(1024)]));
}

const core = [
  { id: 'tool:shrink-thing', kind: 'tool', group: 'video', name: 'Shrink Thing', hash: 'aaaaaaaaaaaa' },
  { id: 'tool:hidden-thing', kind: 'tool', group: 'video', name: 'Hidden Thing', enabledBy: 'helper', hash: 'bbbbbbbbbbbb' },
  { id: 'command:do-thing', kind: 'command', name: 'Do Thing', hash: 'cccccccccccc' },
];
const kept = [{ id: 'topic:thing-window', kind: 'topic', group: 'start', name: 'Thing Window', description: 'A window.' }];

describe('the core version an app pins', () => {
  it('is read from a release address, a git tag or a plain version', () => {
    expect(
      corePin({ dependencies: { 'offlane-core': 'https://github.com/x/offlane-core/releases/download/v1.44.2/offlane-core-1.44.2.tgz' } }),
    ).toEqual({ version: '1.44.2', url: 'https://github.com/x/offlane-core/releases/download/v1.44.2/offlane-core-1.44.2.tgz' });
    expect(corePin({ dependencies: { 'offlane-core': 'github:vkhq/offlane-core#v1.45.0' } })?.version).toBe('1.45.0');
    expect(corePin({ devDependencies: { 'offlane-core': '1.46.1' } })?.url).toMatch(/v1\.46\.1\/offlane-core-1\.46\.1\.tgz$/);
  });

  it('is null when there is none', () => {
    expect(corePin({ dependencies: {} })).toBeNull();
    expect(corePin({ dependencies: { 'offlane-core': 'latest' } })).toBeNull();
  });
});

describe('a file from a .tgz', () => {
  it('is found by its path, and missing when it isn’t there', () => {
    const archive = tgz({ 'package/package.json': '{}', 'package/dist/features.json': '[1,2]' });
    expect(fileFromTgz(archive, 'package/dist/features.json')?.toString()).toBe('[1,2]');
    expect(fileFromTgz(archive, 'package/dist/other.json')).toBeUndefined();
  });
});

describe('merging the lists', () => {
  it('leaves out a tool that is off until turned on, and gives a kept feature its hash', () => {
    const file = mergeFeatures(core, kept, { core: '1.44.0', app: '1.11.0' });
    expect(file.features.map(({ id }) => id)).toEqual(['tool:shrink-thing', 'command:do-thing', 'topic:thing-window']);
    expect(file.features[2].hash).toBe(featureHash(kept[0]));
    expect(file).toMatchObject({ v: 1, core: '1.44.0', app: '1.11.0' });
  });

  it('gives a kept feature a new hash when anything about it changes', () => {
    expect(featureHash(kept[0])).toMatch(/^[0-9a-f]{12}$/);
    expect(featureHash({ ...kept[0], description: 'Another window.' })).not.toBe(featureHash(kept[0]));
    expect(featureHash({ description: 'A window.', ...kept[0] })).toBe(featureHash(kept[0]));
  });

  it('refuses a kept feature that the core now has, or that has a hash written in', () => {
    expect(() => mergeFeatures(core, [{ id: 'command:do-thing', kind: 'command', name: 'Do' }], { core: '', app: '' })).toThrow(
      /the core's list now has too/,
    );
    expect(() => mergeFeatures(core, [{ ...kept[0], hash: 'x' }], { core: '', app: '' })).toThrow(/leave it out/);
  });

  it('takes the kept features out of a features.json made before, to put them back as they are now', () => {
    const before = mergeFeatures(core, [...kept, { id: 'topic:gone', kind: 'topic', name: 'Gone' }], { core: '1', app: '1' });
    expect(coreFromFile(before, 'x', kept).map(({ id }) => id)).toEqual(['tool:shrink-thing', 'command:do-thing']);
    expect(coreFromFile(core, 'x', kept)).toHaveLength(3);
  });
});

describe('npm run docs:sync', () => {
  const root = () => {
    const dir = mkdtempSync(join(tmpdir(), 'docs-sync-'));
    mkdirSync(join(dir, 'content'));
    writeFileSync(join(dir, 'content/features.app.json'), JSON.stringify({ v: 1, features: kept }));
    writeFileSync(join(dir, 'content/features.json'), JSON.stringify({ v: 1, core: '1.0.0', app: '1.0.0', features: [] }));
    return dir;
  };
  const read = (dir) => JSON.parse(readFileSync(join(dir, 'content/features.json'), 'utf8'));

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('reads a local list with --from, and sets the app version given', async () => {
    const dir = root();
    writeFileSync(join(dir, 'list.json'), JSON.stringify({ core: '1.44.0', features: core }));
    vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(await main(['1.11.0', '--from', 'list.json'], dir)).toBe(0);
    expect(read(dir)).toMatchObject({ core: '1.44.0', app: '1.11.0' });
    expect(read(dir).features).toHaveLength(3);
  });

  it('takes the list out of the core release the app pins', async () => {
    const dir = root();
    const pkg = { dependencies: { 'offlane-core': 'https://example.com/offlane-core-1.44.0.tgz' } };
    const archive = tgz({ 'package/dist/features.json': JSON.stringify(core) });
    vi.stubGlobal('fetch', async (url) =>
      String(url).endsWith('package.json') ? new Response(JSON.stringify(pkg)) : new Response(archive),
    );
    vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(await main(['1.11.0'], dir)).toBe(0);
    expect(read(dir)).toMatchObject({ core: '1.44.0', app: '1.11.0' });
  });

  it('says so and leaves features.json alone for a core before 1.44', async () => {
    const dir = root();
    const before = readFileSync(join(dir, 'content/features.json'), 'utf8');
    const pkg = { dependencies: { 'offlane-core': 'https://example.com/v1.41.0/offlane-core-1.41.0.tgz' } };
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify(pkg)));
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main(['1.10.0'], dir)).toBe(1);
    expect(error.mock.calls[0][0]).toMatch(/offlane-core 1\.41\.0, which has no dist\/features\.json/);
    expect(readFileSync(join(dir, 'content/features.json'), 'utf8')).toBe(before);
  });
});
