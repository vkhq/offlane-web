import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { main, markReviewed } from './reviewed.mjs';

const features = [
  { id: 'tool:shrink-thing', hash: 'new1' },
  { id: 'command:do-thing', hash: 'new2' },
  { id: 'command:another-thing', hash: 'new3' },
];

describe('marking features as reviewed', () => {
  it('writes their hashes as they are now, in order of id', () => {
    const reviewed = markReviewed({ 'tool:shrink-thing': 'old', 'command:another-thing': 'kept' }, features, ['tool:shrink-thing', 'command:do-thing']);
    expect(Object.entries(reviewed)).toEqual([
      ['command:another-thing', 'kept'],
      ['command:do-thing', 'new2'],
      ['tool:shrink-thing', 'new1'],
    ]);
  });

  it('refuses an id that is no feature', () => {
    expect(() => markReviewed({}, features, ['tool:nothing'])).toThrow('tool:nothing is no feature');
  });
});

describe('npm run docs:reviewed', () => {
  afterEach(() => vi.restoreAllMocks());

  function project() {
    const root = mkdtempSync(join(tmpdir(), 'docs-reviewed-'));
    mkdirSync(join(root, 'content/docs/(tools)/(video)'), { recursive: true });
    writeFileSync(
      join(root, 'content/docs/(tools)/(video)/shrink-thing.mdx'),
      '---\ntitle: Shrink\ndescription: Shrink.\ncovers: [tool:shrink-thing, command:do-thing]\n---\n',
    );
    writeFileSync(join(root, 'content/features.json'), JSON.stringify({ v: 1, core: '', app: '', features }));
    return root;
  }
  const read = (root) => readFileSync(join(root, 'content/reviewed.json'), 'utf8');

  it('marks every feature a page covers, with --page', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const root = project();
    expect(main(['--page', 'shrink-thing'], root)).toBe(0);
    expect(read(root)).toBe('{\n  "command:do-thing": "new2",\n  "tool:shrink-thing": "new1"\n}\n');
  });

  it('marks the features named', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const root = project();
    expect(main(['command:another-thing'], root)).toBe(0);
    expect(JSON.parse(read(root))).toEqual({ 'command:another-thing': 'new3' });
  });

  it('says what to name when nothing is', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(main([], project())).toBe(1);
    expect(main(['--page', 'nothing'], project())).toBe(1);
    expect(error).toHaveBeenCalledTimes(2);
  });
});
