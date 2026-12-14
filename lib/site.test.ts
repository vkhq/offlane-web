import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { themeColours } from './docs/theme-colours';
import { isProduction, siteUrl } from './site';

describe('the site', () => {
  it('is production only where Vercel says so', () => {
    expect(isProduction('production')).toBe(true);
    expect(isProduction('preview')).toBe(false);
    expect(isProduction(undefined)).toBe(false);
  });

  it('gives addresses on the production host', () => {
    expect(siteUrl('/')).toBe('https://www.offlane.app/');
    expect(siteUrl('/docs/install')).toBe('https://www.offlane.app/docs/install');
  });
});

describe('the share pictures', () => {
  it('take their colours from the theme', () => {
    const css = readFileSync('app/theme.css', 'utf8');
    expect(themeColours(css, ['canvas', 'ink', 'ink-soft', 'brand', 'line'])).toEqual({
      canvas: '#f7f7f4',
      ink: '#26251e',
      'ink-soft': '#65645e',
      brand: '#e5432a',
      line: '#cdcdc9',
    });
    expect(() => themeColours(css, ['nothing'])).toThrow('--color-nothing');
  });
});
