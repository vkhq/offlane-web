import { describe, expect, it } from 'vitest';
import { getFeature, readFeatures } from './features';
import { isNew } from './labels';
import { getShot, readShots, shotUrl } from './shots';

const feature = {
  id: 'tool:compress-video',
  kind: 'tool',
  group: 'video',
  name: 'Compress Video',
  options: [{ key: 'quality', label: 'Quality', kind: 'choice', value: 'medium', choices: ['low', 'medium'] }],
  hash: 'a1b2c3',
};

describe('features.json', () => {
  it('reads the file as it is now', () => {
    expect(getFeature('tool:compress-video')?.kind).toBe('tool');
    expect(getFeature('tool:make-coffee')).toBeUndefined();
  });

  it('reads a full file', () => {
    const file = readFeatures({ v: 1, core: '1.38.2', app: '1.9.0', features: [feature] });
    expect(file.features[0].name).toBe('Compress Video');
  });

  it('refuses another version of the format', () => {
    expect(() => readFeatures({ v: 2, core: '', app: '', features: [] })).toThrow();
  });

  it('refuses an id that is listed twice, or that names another kind', () => {
    expect(() => readFeatures({ v: 1, core: '', app: '', features: [feature, feature] })).toThrow();
    expect(() =>
      readFeatures({ v: 1, core: '', app: '', features: [{ ...feature, kind: 'command' }] }),
    ).toThrow();
  });
});

describe('shots.json', () => {
  it('reads the file as it is now', () => {
    // The file now holds pictures, so an id with none is asked for instead.
    expect(getShot('tool:no-such-tool')).toBeUndefined();
    expect(getShot('constructor')).toBeUndefined();
  });

  it('reads a full file, and gives each picture its address', () => {
    const file = readShots({
      'tool:compress-video': { file: 'tool:compress-video.a1b2c3.webp', width: 640, height: 400, app: '1.9.0' },
    });
    expect(shotUrl(file['tool:compress-video'])).toBe('/shots/tool:compress-video.a1b2c3.webp');
  });

  it('refuses a picture that is not WebP, or has no size', () => {
    expect(() => readShots({ a: { file: 'a.png', width: 1, height: 1, app: '' } })).toThrow();
    expect(() => readShots({ a: { file: 'a.webp', width: 0, height: 1, app: '' } })).toThrow();
  });
});

describe('the New label', () => {
  it('is on a page whose feature came in the current minor version', () => {
    expect(isNew('1.9.0', '1.9.2')).toBe(true);
    expect(isNew('1.8.0', '1.9.0')).toBe(false);
    expect(isNew(undefined, '1.9.0')).toBe(false);
  });

  it('is on no page while the app version is unknown', () => {
    expect(isNew('1.9.0', '')).toBe(false);
  });
});
