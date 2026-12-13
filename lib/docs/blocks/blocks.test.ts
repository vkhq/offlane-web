import type { Root } from 'fumadocs-core/page-tree';
import { describe, expect, it } from 'vitest';
import { allFeatures, type Feature } from '../features';
import { GROUPS } from '../groups';
import { deepLinkFor, featureAnchor, requireFeature, requireOpenable } from './features';
import { splitKeys, spokenKeys } from './keys';
import { needsParts } from './needs';
import { checkOptionNames, optionRows } from './options';
import { GROUP_DESCRIPTIONS, sectionsOf } from './sections';

const labels = (text: string) => splitKeys(text).map(({ label }) => label);
const spoken = (text: string) => spokenKeys(splitKeys(text));

describe('<Keys>', () => {
  it('splits modifiers from the key they go with', () => {
    expect(labels('⌘⇧P')).toEqual(['⌘', '⇧', 'P']);
    expect(labels('⌥Space')).toEqual(['⌥', 'Space']);
    expect(labels('⌃X')).toEqual(['⌃', 'X']);
    expect(labels('⌘↵')).toEqual(['⌘', '↵']);
    expect(labels('F2')).toEqual(['F2']);
    expect(labels('⌘')).toEqual(['⌘']);
  });

  it('says each key by its name', () => {
    expect(spoken('⌘⇧P')).toBe('Command Shift P');
    expect(spoken('⌥Space')).toBe('Option Space');
    expect(spoken('⌃⌥⌘↵')).toBe('Control Option Command Return');
    expect(spoken('⌥`')).toBe('Option Backtick');
    expect(spoken('Esc')).toBe('Escape');
  });

  it('shows a letter as a capital, as it is on the keyboard', () => {
    expect(labels('⌘k')).toEqual(['⌘', 'K']);
  });

  it('drops spaces and plus signs between keys, but keeps a plus key', () => {
    expect(labels('⌘ K')).toEqual(['⌘', 'K']);
    expect(labels('Ctrl+Shift+X')).toEqual(['⌃', '⇧', 'X']);
    expect(labels('⌘+')).toEqual(['⌘', '+']);
  });
});

describe('<OpenInOffline>', () => {
  it('writes the link as the app’s core does, with the colon kept', () => {
    expect(deepLinkFor('tool:compress-video')).toBe('offlane://run/tool:compress-video');
    expect(deepLinkFor('command:system-sleep')).toBe('offlane://run/command:system-sleep');
    // Anything else a link can't hold is escaped.
    expect(deepLinkFor('tool:a b/c')).toBe('offlane://run/tool:a%20b%2Fc');
  });

  it('opens a tool or a command that the app has', () => {
    expect(requireOpenable('tool:compress-video').name).toBe('Compress Video');
  });

  it('refuses another kind of feature', () => {
    const card = allFeatures().find(({ kind }) => kind === 'card');
    expect(card).toBeDefined();
    expect(() => requireOpenable(card!.id)).toThrow(/only a tool: or command:/);
    expect(() => requireOpenable('app:finder')).toThrow(/only a tool: or command:/);
  });

  it('refuses an id the app doesn’t have', () => {
    expect(() => requireOpenable('tool:make-coffee')).toThrow(/isn't in content\/features.json/);
  });
});

describe('<Feature>', () => {
  it('gives a section an id that an address can name', () => {
    expect(featureAnchor('command:paste-plain-text')).toBe('command-paste-plain-text');
  });

  it('refuses an id the app doesn’t have', () => {
    expect(() => requireFeature('command:make-coffee', 'Feature')).toThrow(/<Feature> names/);
    expect(requireFeature('tool:trim-video', 'Feature').kind).toBe('tool');
  });
});

const tool = (options: Feature['options']): Feature => ({
  id: 'tool:example',
  kind: 'tool',
  name: 'Example',
  options,
  hash: 'abc',
});

describe('<Options>', () => {
  it('says what each option offers and starts as', () => {
    const rows = optionRows(
      tool([
        { key: 'shadow', label: 'Shadow', kind: 'select', value: 'Soft', choices: ['None', 'Soft', 'Strong'] },
        { key: 'mute', label: 'Remove Audio', kind: 'toggle', value: false },
        { key: 'quality', label: 'Quality', kind: 'slider', value: 80 },
        { key: 'colour', label: 'Colour', kind: 'colour', value: '#2f6feb' },
        { key: 'width', label: 'Width', kind: 'number', value: 1920 },
      ]),
    );
    expect(rows.map(({ label, offers, startsAs }) => [label, offers, startsAs])).toEqual([
      ['Shadow', 'None, Soft or Strong', 'Soft'],
      ['Remove Audio', 'On or off', 'Off'],
      ['Quality', 'A percentage, on a slider', '80%'],
      ['Colour', 'Any colour', '#2F6FEB'],
      ['Width', 'A number', '1920'],
    ]);
  });

  it('says plainly what an empty value means', () => {
    const rows = optionRows(
      tool([
        { key: 'engine', label: 'Engine', kind: 'engine', value: '' },
        { key: 'language', label: 'Language', kind: 'macChoice', value: '' },
        { key: 'name', label: 'Save As', kind: 'text', value: '' },
        { key: 'password', label: 'Password', kind: 'password' },
        { key: 'picture', label: 'Picture', kind: 'file' },
      ]),
    );
    expect(rows.map(({ startsAs }) => startsAs)).toEqual([
      'Chosen for you',
      'Chosen for you',
      'Blank',
      'None',
      'None',
    ]);
  });

  it('shows a fixed line as it is, with nothing to start as', () => {
    const [row] = optionRows(tool([{ key: 'format', label: 'Format', kind: 'info', value: 'MP4 · H.264' }]));
    expect(row).toMatchObject({ label: 'Format', offers: 'MP4 · H.264', startsAs: '', fixed: true });
  });

  it('leaves out what the tool’s editor sets on the file', () => {
    const rows = optionRows(
      tool([
        { key: 'plan', label: 'Pages', kind: 'plan', value: '' },
        { key: 'left', label: 'Left', kind: 'editor', value: 0 },
        { key: 'tracks', label: 'Tracks', kind: 'editorList', value: '' },
        { key: 'name', label: 'Save As', kind: 'text', value: '' },
      ]),
    );
    expect(rows.map(({ key }) => key)).toEqual(['name']);
  });

  it('has a row for every listed option of every tool, in the file’s words', () => {
    for (const feature of allFeatures().filter(({ kind }) => kind === 'tool')) {
      for (const row of optionRows(feature)) {
        const option = feature.options!.find(({ key }) => key === row.key)!;
        expect(row.label).toBe(option.label);
        if (option.choices && typeof option.value === 'string' && option.value !== '') {
          expect(option.choices).toContain(row.startsAs);
        }
        expect(row.offers).not.toBe('');
      }
    }
  });

  it('refuses an <Option> the tool doesn’t have', () => {
    const rows = optionRows(tool([{ key: 'quality', label: 'Quality', kind: 'slider', value: 80 }]));
    expect(() => checkOptionNames('example', ['quality'], rows)).not.toThrow();
    expect(() => checkOptionNames('example', ['qualty'], rows)).toThrow(/no such option.*quality/);
  });
});

describe('<Needs>', () => {
  it('puts what is needed in words', () => {
    expect(needsParts({ macos: 26, toolkit: 'media', permission: 'accessibility' })).toEqual([
      'macOS 26 or later',
      'Media toolkit',
      'Accessibility',
    ]);
    expect(needsParts({ permission: 'input-monitoring, accessibility' })).toEqual([
      'Input Monitoring',
      'Accessibility',
    ]);
    expect(needsParts({})).toEqual([]);
  });
});

describe('the home page’s groups', () => {
  const page = (url: string) => ({ type: 'page' as const, name: url, url });

  it('lists each group that has pages, leading to its first page', () => {
    const tree: Root = {
      name: 'Docs',
      children: [
        { type: 'separator', $id: 'group:start', name: 'Start Here' },
        page('/docs'),
        page('/docs/install'),
        { type: 'separator', $id: 'group:tools', name: 'Tools' },
        {
          type: 'folder',
          name: 'Video',
          children: [page('/docs/compress-video'), page('/docs/trim-video')],
        },
        { type: 'separator', $id: 'group:help', name: 'Help' },
      ],
    };
    expect(sectionsOf(tree)).toEqual([
      expect.objectContaining({ id: 'start', name: 'Start Here', url: '/docs', pages: 2 }),
      expect.objectContaining({ id: 'tools', name: 'Tools', url: '/docs/compress-video', pages: 2 }),
    ]);
  });

  it('has a line for every group', () => {
    expect(GROUPS.filter(({ id }) => !GROUP_DESCRIPTIONS[id])).toEqual([]);
  });
});
