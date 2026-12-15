import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { findMistakes, main, proseOfCode, proseOfPage, readWordList, speller } from './spell.mjs';

const ours = new Set(['Offlane', 'macOS', 'toolkit', 'Organize']);

/** The words a page's prose gets wrong. */
function wrongIn(/** @type {string} */ source, words = ours) {
  return findMistakes('page.mdx', proseOfPage(source), speller(words)).map((mistake) => mistake.word);
}

const page = (/** @type {string} */ body) => `---\ntitle: Page\ndescription: A page.\ncovers: [tool:a-thing]\n---\n\n${body}\n`;

describe('the spelling check', () => {
  it('finds a misspelt word, with its line and column', () => {
    const source = page('Open the window.\n\nPress the buton to start.');
    expect(findMistakes('page.mdx', proseOfPage(source), speller(ours))).toEqual([
      { file: 'page.mdx', line: 9, column: 11, word: 'buton' },
    ]);
  });

  it('finds the whole word after a character written with two units', () => {
    expect(wrongIn(page('The 📎 icon, then the 📎 buton.'))).toEqual(['buton']);
  });

  it('finds an American spelling', () => {
    expect(wrongIn(page('Choose a color, then center it. Organize the pages.'))).toEqual(['color', 'center']);
    expect(wrongIn(page('The pages are organized in the gray folder.'))).toEqual(['organized', 'gray']);
  });

  it('passes British spelling', () => {
    expect(wrongIn(page('Choose a colour, centre it, organise the pages and recognise the grey licence.'))).toEqual([]);
  });

  it('passes a word on our list, with a capital, in capitals, and with ’s', () => {
    expect(wrongIn(page('Offlane’s toolkit. Toolkit first. TOOLKIT. macOS and macOS’s.'))).toEqual([]);
  });

  it('passes a word written with capitals on our list only as written', () => {
    expect(wrongIn(page('**Organize PDF** puts pages in order.'))).toEqual([]);
    expect(wrongIn(page('You can organize the pages.'))).toEqual(['organize']);
  });

  it('passes keys and code', () => {
    expect(wrongIn(page('Press <Keys>⌘⇧Esc</Keys>, then type `qwrtz --colr` and run:\n\n```sh\nnpx xyzzy --colr\n```'))).toEqual([]);
  });

  it('passes addresses, email addresses, file names and ids', () => {
    const source = page(
      'See [the guide](https://exampel.com/colr) or https://exampel.org, write to someone@exampel.com, open grnch.pdf, and look in ~/Librarry.\n\n<OpenInOffline id="tool:compres-thingz" />',
    );
    expect(wrongIn(source)).toEqual([]);
  });

  it('reads the alt, caption and title of a block, and no other attribute', () => {
    const source = page('<Shot id="tool:qwrtz" alt="The windw." caption="A captoin." />\n\n<Step title="Opn it">Then.</Step>');
    expect(wrongIn(source)).toEqual(['windw', 'captoin', 'Opn']);
  });

  it('reads the title and description, but not the ids in covers', () => {
    const source = '---\ntitle: Colr Thing\ndescription: Makes a colr.\ncovers: [tool:qwrtz-thing]\n---\n\nText.\n';
    expect(wrongIn(source)).toEqual(['Colr', 'colr']);
  });

  it('passes the word after a {/* name */} mark, and only that word', () => {
    expect(wrongIn(page('It starts with {/* name */}Qwrtzly and Zxcvbly.'))).toEqual(['Zxcvbly']);
  });

  it('reads words joined by hyphens together first, then one by one', () => {
    expect(wrongIn(page('Turn on Wi-Fi. A sharp-edgd line. H-264 and a 4K-ready one.'), new Set(['Wi-Fi']))).toEqual(['edgd']);
  });
});

describe('the words of the home page', () => {
  /** The words a TSX file gets wrong. */
  const wrongInCode = (/** @type {string} */ source) =>
    findMistakes('page.tsx', proseOfCode(source, 'page.tsx'), speller(ours)).map((mistake) => mistake.word);

  it('reads the text between tags and the strings that are words', () => {
    const source = [
      "import { qwrtz } from './qwrtz';",
      "const TITLE = 'The colr of things';",
      'export default function Page() {',
      '  return (',
      '    <a href="/qwrtz" className="text-qwrtz flex-colr" aria-label="Pagez">',
      '      <img src="/brand/qwrtz.png" alt="A picturr" />',
      '      Download for Mac, or the bukton. Press <kbd>⌥Spcae</kbd>.',
      '    </a>',
      '  );',
      '}',
    ].join('\n');
    expect(wrongInCode(source)).toEqual(['colr', 'Pagez', 'picturr', 'bukton']);
  });

  it('leaves out class names, ids, commands and comments', () => {
    const source = [
      '// A commnt is for the people who read the code.',
      "const FOCUS = 'focus-visible:outline-2 qwrtz-colr';",
      "const COMMANDS = ['brew tap qwrtz/tap'];",
      'const LINK = `rounded-sm ${FOCUS} hover:decoration-ink`;',
    ].join('\n');
    expect(wrongInCode(source)).toEqual([]);
  });
});

describe('the word list', () => {
  it('reads a word to a line, with comments', () => {
    expect([...readWordList('# Our words\nalpha\nBeta\ngamma\n').words]).toEqual(['alpha', 'Beta', 'gamma']);
  });

  it('must be in order, ignoring capitals, with each word once', () => {
    expect(readWordList('beta\nAlpha\n').problems).toEqual([
      'content/words.txt:2: "Alpha" is out of order. The list is sorted, ignoring capitals: it goes before "beta".',
    ]);
    expect(readWordList('alpha\nalpha\n').problems).toEqual(['content/words.txt:2: "alpha" is on the list twice.']);
  });
});

describe('npm run docs:spell', () => {
  afterEach(() => vi.restoreAllMocks());

  function project(/** @type {string} */ body) {
    const root = mkdtempSync(join(tmpdir(), 'docs-spell-'));
    mkdirSync(join(root, 'content/docs/(start)'), { recursive: true });
    mkdirSync(join(root, 'app'));
    writeFileSync(join(root, 'content/docs/(start)/index.mdx'), page(body));
    writeFileSync(join(root, 'content/words.txt'), 'Offlane\n');
    writeFileSync(join(root, 'app/page.tsx'), 'export default function Page() {\n  return <p>Offlane, on your Mac.</p>;\n}\n');
    writeFileSync(join(root, 'app/home.ts'), "export const HEADLINE = 'The small jobs with your files.';\n");
    return root;
  }

  it('names the file, line and word, and fails', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(main(project('Offlane picks a color.'))).toBe(1);
    expect(log.mock.calls.map(([line]) => line)).toContain('content/docs/(start)/index.mdx:7:17  color');
  });

  it('passes when every word is right', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(main(project('Offlane picks a colour.'))).toBe(0);
    expect(log).toHaveBeenCalledWith('No spelling mistakes.');
  });
});
