import { describe, expect, it } from 'vitest';
import { urlOf as siteUrlOf } from './links';
import { leftoverTags, pageMarkdown, searchData } from './markdown.mjs';
import { readPage, urlOf } from './read.mjs';

const options = [
  { key: 'quality', label: 'Quality', kind: 'select', value: 'Medium', choices: ['Low', 'Medium', 'High'] },
  { key: 'keep', label: 'Keep Original', kind: 'toggle', value: true },
];
const getFeature = (id: string) => (id === 'tool:shrink-thing' ? { options } : undefined);

const source = [
  '---',
  'title: Shrink Thing',
  'description: Make a thing smaller.',
  'covers: [tool:shrink-thing]',
  '---',
  "import { Extra } from 'somewhere';",
  '',
  '<Needs macos="14" toolkit="media" permission="screen-recording" />',
  '',
  'Press <Keys>⌘K</Keys> to start. <OpenInOffline id="tool:shrink-thing" />',
  '',
  '<OpenInOffline id="tool:shrink-thing" />',
  '',
  '<Shot id="tool:shrink-thing" alt="The tool with a thing in it" caption="Shrinking" />',
  '',
  '## Options [#choices]',
  '',
  '<Options tool="shrink-thing" />',
  '',
  '<Note>',
  'Read [Install](/docs/install#disk-image) first.',
  '</Note>',
  '',
  '<Warning>It takes a while.</Warning>',
  '',
  '<Steps>',
  '<Step>',
  'Open it.',
  '</Step>',
  '<Step>',
  'Drop a file on it.',
  '</Step>',
  '</Steps>',
  '',
  '<Feature id="command:do-thing">',
  '### Do the thing',
  '',
  'Text {1 + 1} and <Extra>more</Extra>.',
  '</Feature>',
].join('\n');

const page = readPage('(tools)/(video)/shrink-thing.mdx', source);

describe('a page as Markdown', () => {
  const markdown = pageMarkdown(page, getFeature);

  it('has no tags left in it', () => {
    expect(leftoverTags(markdown)).toEqual([]);
    expect(leftoverTags('<Note>hi</Note> `<Keys>` ```\n<x>\n```')).toEqual(['Note', 'Note']);
  });

  it('starts with the title and what the page is about', () => {
    expect(markdown.startsWith('# Shrink Thing\n\nMake a thing smaller.\n\n')).toBe(true);
  });

  it('puts each block into words', () => {
    expect(markdown).toContain('Needs macOS 14 or later, the Media toolkit and the Screen Recording permission.');
    expect(markdown).toContain('Press ⌘K to start.\n');
    expect(markdown).toContain('*The tool with a thing in it*');
    expect(markdown).toContain('| Quality       | Medium    | Low, Medium, High |');
    expect(markdown).toContain('| Keep Original | On        |                   |');
    expect(markdown).toContain('> **Note:** Read [Install](https://www.offlane.app/docs/install#disk-image) first.');
    expect(markdown).toContain('> **Warning:** It takes a while.');
    expect(markdown).toContain('1. Open it.\n2. Drop a file on it.');
    expect(markdown).toContain('### Do the thing\n\nText and more.');
  });

  it('leaves out the button that opens the tool, and the code', () => {
    expect(markdown).not.toMatch(/OpenInOffline|import|1 \+ 1/);
  });

  it('is the page’s Markdown for a page with no body', () => {
    const empty = readPage('(start)/x.mdx', '---\ntitle: X\ndescription: Y.\ncovers: []\n---\n');
    expect(pageMarkdown(empty, getFeature)).toBe('# X\n\nY.\n');
  });
});

describe('a page’s text for search', () => {
  const data = searchData(page.tree, getFeature);

  it('has its headings with their ids', () => {
    expect(data.headings).toEqual([
      { id: 'choices', content: 'Options' },
      { id: 'do-the-thing', content: 'Do the thing' },
    ]);
  });

  it('has the blocks’ words, each under its heading, and no markup', () => {
    const contents = data.contents.map(({ heading, content }) => `${heading ?? ''}: ${content}`);
    expect(contents).toContain(': Press ⌘K to start.');
    expect(contents).toContain('choices: Quality, Medium, Low, Medium, High');
    expect(contents).toContain('choices: Note: Read Install first.');
    expect(contents).toContain('choices: Open it.');
    expect(contents.join('\n')).not.toMatch(/[<>*|#]/);
  });
});

describe('reading a page', () => {
  it('gives the same address the site does', () => {
    for (const path of ['(start)/index.mdx', '(start)/install.mdx', '(tools)/(video)/compress-video.mdx', '(launcher)/x.md']) {
      expect(urlOf(path)).toBe(siteUrlOf(path));
    }
  });

  it('finds its place, pictures, the features its blocks name, and where each <Feature> starts', () => {
    expect(page).toMatchObject({
      name: 'shrink-thing',
      group: 'tools',
      kind: 'video',
      shots: ['tool:shrink-thing'],
      named: ['tool:shrink-thing', 'command:do-thing'],
      featureSections: { 'command:do-thing': 'do-the-thing' },
      links: ['/docs/install#disk-image'],
    });
  });

  it('starts a <Feature> with no heading of its own at the heading before it', () => {
    const other = readPage(
      '(work)/x.mdx',
      '---\ntitle: X\ndescription: Y.\ncovers: []\n---\n\n<Feature id="tool:a">Top</Feature>\n\n## Later\n\n<Feature id="tool:b">\nB\n</Feature>\n',
    );
    expect(other.featureSections).toEqual({ 'tool:a': null, 'tool:b': 'later' });
  });
});
