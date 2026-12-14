import { describe, expect, it } from 'vitest';
import { askedFor, distance, nearestPages } from './nearest';

const pages = [
  { url: '/docs', title: 'Introduction' },
  { url: '/docs/install', title: 'Install' },
  { url: '/docs/clipboard-history', title: 'Clipboard History' },
  { url: '/docs/compress-video', title: 'Compress Video' },
  { url: '/docs/compress-pdf', title: 'Compress PDF' },
  { url: '/docs/trim-video', title: 'Trim Video' },
];
const titles = (path: string) => nearestPages(path, pages).map(({ title }) => title);

describe('the pages nearest to an address', () => {
  it('reads the name out of the address', () => {
    expect(askedFor('/docs/Compress%20Video/')).toBe('compress-video');
    expect(askedFor('/docs/install.md')).toBe('install');
    expect(askedFor('/docs/')).toBe('');
  });

  it('counts the letters to change, with two swapped as one', () => {
    expect(distance('video', 'video')).toBe(0);
    expect(distance('vidoe', 'video')).toBe(1);
    expect(distance('', 'abc')).toBe(3);
  });

  it('are three, the nearest first', () => {
    expect(titles('/docs/compres-video')).toEqual(['Compress Video', 'Compress PDF', 'Trim Video']);
    expect(titles('/docs/clipbord-histroy')[0]).toBe('Clipboard History');
  });

  it('match a part of a name, and a title', () => {
    expect(titles('/docs/clipboard')[0]).toBe('Clipboard History');
    expect(titles('/docs/introduction')[0]).toBe('Introduction');
  });

  it('are none for an address with no name in it', () => {
    expect(titles('/docs')).toEqual([]);
  });
});
