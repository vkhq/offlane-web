// @ts-check
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import dictionary from 'dictionary-en-gb';
import { frontmatter } from 'fumadocs-core/content/md/frontmatter';
import ts from 'typescript';
import Typo from 'typo-js';
import { isElement, listPages, parseBody, walk } from '../../lib/docs/read.mjs';
import { FILES } from './files.mjs';

// Checks the spelling of the manual and the home page, in British English.
//
// Each file is turned into its prose: a copy of it with everything that is
// not words for a reader (code, addresses, ids, keys, class names) blanked
// out, line for line, so that a word's line and column are where it is in
// the file. Each word of that prose must then be in the dictionary or on
// our own list, content/words.txt.
//
// The dictionary is SCOWL's British English with -ise endings, the
// spelling the manual is written in, so "color", "center" and "organize"
// are all mistakes. It is read from node_modules by Typo.js, a Hunspell
// checker in plain JavaScript, so the check needs no network.

/** The files checked beside the manual's pages: the home page's words. */
export const SITE_FILES = ['app/page.tsx', 'app/home.ts'];

/** Our own words: names, macOS terms, file formats, and words the app
 *  writes another way. */
export const WORD_LIST = 'content/words.txt';

/** The attributes of a block that hold words: the rest are ids, names of
 *  tools and settings, and addresses. */
const WORD_ATTRIBUTES = new Set(['alt', 'caption', 'title']);

/** The fields of a page's frontmatter that hold words; `covers` holds ids. */
const WORD_FIELDS = ['title', 'description'];

/** The blocks whose insides are not words: keys to press. */
const NOT_WORDS = ['Keys'];

/** Things in prose that look like words but are addresses, email
 *  addresses, paths, or names with a dot in them: a file (report.pdf,
 *  .DS_Store) or a site (example.com). Blanked out before the words are
 *  picked out. */
const NOT_PROSE = [
  /\b[a-z][a-z\d+.-]*:\/\/\S*/g,
  /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
  /~\/\S*/g,
  /(?<![\p{L}\p{M}\p{N}])(?:\.[\p{L}\p{M}\p{N}_]+|[\p{L}\p{M}\p{N}_-]+(?:\.[\p{L}\p{M}\p{N}_-]+)+)/gu,
];

/** A word: letters, with an apostrophe inside it ("can’t"), or digits,
 *  which are picked out only to be passed over ("MP4"). Words joined by
 *  hyphens are read together first, so that "Wi-Fi" can be on the list. */
const PART = String.raw`[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}]+)*`;
const WORD = new RegExp(`${PART}(?:-${PART})*`, 'gu');

/** The comment that marks the word straight after it as a name the list
 *  can't hold, such as an app of another maker that the app itself names:
 *  `{/* name *\/}`. */
const NAME_MARK = /^\s*\/\*\s*name\s*\*\/\s*$/;

/**
 * @typedef {object} Mistake
 * @property {string} file
 * @property {number} line From 1.
 * @property {number} column From 1.
 * @property {string} word
 */

/** A blank copy of a text, with only its line endings kept: a space for
 *  each UTF-16 unit, so that offsets into the text still hold. */
function blank(/** @type {string} */ source) {
  return Array.from({ length: source.length }, (_, i) => (source[i] === '\n' || source[i] === '\r' ? source[i] : ' '));
}

/** Copies source[start, end) into a blank copy. */
function keep(/** @type {string[]} */ prose, /** @type {string} */ source, /** @type {number} */ start, /** @type {number} */ end) {
  for (let i = Math.max(0, start); i < Math.min(end, source.length); i += 1) prose[i] = source[i];
}

/**
 * The prose of a page of the manual: its title and description, its text,
 * and the alt, caption and title of its blocks. Code, links' addresses,
 * frontmatter ids, <Keys> and every other attribute are left out.
 * @param {string} source
 * @returns {string}
 */
export function proseOfPage(source) {
  const prose = blank(source);
  const { content } = frontmatter(source);
  const offset = source.length - content.length;

  // The frontmatter, a field to a line.
  const head = source.slice(0, offset);
  let at = 0;
  for (const line of head.split('\n')) {
    const field = /^(\w+):[ \t]*(.*)$/.exec(line);
    if (field && WORD_FIELDS.includes(field[1])) keep(prose, source, at + line.length - field[2].length, at + line.length);
    at += line.length + 1;
  }

  const tree = parseBody(content);
  /** @type {Set<unknown>} */
  const skipped = new Set();
  /** Where each {/* name *\/} mark ends. */
  const names = [];
  for (const node of walk(tree)) {
    if (skipped.has(node)) continue;
    if (node.type === 'mdxTextExpression' && NAME_MARK.test(node.value) && node.position) {
      names.push(offset + (node.position.end.offset ?? 0));
    }
    if (NOT_WORDS.some((name) => isElement(node, name))) {
      for (const inner of walk(node)) skipped.add(inner);
      continue;
    }
    // A bare address is a link whose text is the address.
    if (node.type === 'link' && node.children.length === 1 && node.children[0].type === 'text') {
      const text = node.children[0].value;
      if (text === node.url || `mailto:${text}` === node.url) skipped.add(node.children[0]);
    }
    if (node.type === 'text' && node.position) {
      keep(prose, source, offset + (node.position.start.offset ?? 0), offset + (node.position.end.offset ?? 0));
    }
    if ((node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') && node.position) {
      for (const attr of node.attributes) {
        if (attr.type !== 'mdxJsxAttribute' || !WORD_ATTRIBUTES.has(attr.name) || typeof attr.value !== 'string') continue;
        const position = /** @type {{ position?: import('unist').Position }} */ (attr).position;
        if (!position) continue;
        const start = offset + (position.start.offset ?? 0);
        const end = offset + (position.end.offset ?? 0);
        const inside = source.indexOf(attr.value, source.indexOf('=', start));
        if (inside >= 0 && inside + attr.value.length <= end) keep(prose, source, inside, inside + attr.value.length);
      }
    }
  }
  // The word after a name mark is left out.
  for (const end of names) {
    const word = new RegExp(WORD.source, 'uy');
    word.lastIndex = end;
    const match = word.exec(prose.join(''));
    if (match) for (let i = end; i < end + match[0].length; i += 1) prose[i] = ' ';
  }
  return prose.join('');
}

/** The attributes and properties in code whose strings are words. */
const WORD_NAMES = new Set(['alt', 'title', 'description', 'aria-label', 'siteName']);

/**
 * The prose of a page written in TSX or TS: the text between its tags, and
 * the strings that are words. A string is words when it is given to one of
 * WORD_NAMES, or is written as a sentence: it starts with a capital letter
 * and has a space in it. Keys, class names, addresses, ids, commands and
 * comments are left out.
 * @param {string} source
 * @param {string} name The file's name, which says whether it has JSX.
 * @returns {string}
 */
export function proseOfCode(source, name) {
  const prose = blank(source);
  const kind = name.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, kind);

  /** The name a string is given to, as an attribute or a property. */
  const givenTo = (/** @type {ts.Node} */ node) => {
    const parent = node.parent;
    if (ts.isJsxAttribute(parent)) return parent.name.getText(file);
    if (ts.isJsxExpression(parent) && ts.isJsxAttribute(parent.parent)) return parent.parent.name.getText(file);
    if (ts.isPropertyAssignment(parent) && parent.initializer === node) return parent.name.getText(file);
    return undefined;
  };
  const isSentence = (/** @type {string} */ text) => /^\s*\p{Lu}/u.test(text) && /\S\s+\S/.test(text);

  /** @param {ts.Node} node */
  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    // Keys to press, as <kbd> or <Keys>, as on the manual's pages.
    if (ts.isJsxElement(node) && ['kbd', ...NOT_WORDS].includes(node.openingElement.tagName.getText(file))) return;
    if (ts.isJsxText(node)) {
      keep(prose, source, node.getStart(file), node.getEnd());
      return;
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const to = givenTo(node);
      if ((to !== undefined && WORD_NAMES.has(to)) || (to !== 'className' && isSentence(node.text))) {
        keep(prose, source, node.getStart(file) + 1, node.getEnd() - 1);
      }
      return;
    }
    if (ts.isTemplateExpression(node)) {
      const parts = [node.head, ...node.templateSpans.map((span) => span.literal)];
      const to = givenTo(node);
      const text = parts.map((part) => part.text).join(' ');
      if ((to !== undefined && WORD_NAMES.has(to)) || (to !== 'className' && isSentence(text.trim() ? text : ''))) {
        for (const part of parts) keep(prose, source, part.getStart(file), part.getEnd());
      }
      // The expressions inside may have words of their own.
      for (const span of node.templateSpans) visit(span.expression);
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return prose.join('');
}

/** The order of the word list: by the word in small letters, then as written. */
export function compareWords(/** @type {string} */ a, /** @type {string} */ b) {
  const [x, y] = [a.toLowerCase(), b.toLowerCase()];
  if (x !== y) return x < y ? -1 : 1;
  return a === b ? 0 : a < b ? -1 : 1;
}

/**
 * Reads the word list: a word to a line, in order, with lines starting
 * with # as comments. Gives the words, and what is wrong with the list.
 * @param {string} text
 * @returns {{ words: Set<string>, problems: string[] }}
 */
export function readWordList(text) {
  const words = new Set();
  const problems = [];
  let last = '';
  text.split('\n').forEach((raw, index) => {
    const word = raw.trim();
    if (word === '' || word.startsWith('#')) return;
    const where = `${WORD_LIST}:${index + 1}`;
    if (/\s/.test(word)) problems.push(`${where}: "${word}" is more than one word. Add each word on its own line.`);
    if (last !== '' && compareWords(last, word) >= 0) {
      problems.push(
        compareWords(last, word) === 0
          ? `${where}: "${word}" is on the list twice.`
          : `${where}: "${word}" is out of order. The list is sorted, ignoring capitals: it goes before "${last}".`,
      );
    }
    words.add(word);
    last = word;
  });
  return { words, problems };
}

/** The British English dictionary, loaded once. */
let british = /** @type {Typo | undefined} */ (undefined);
function dictionaryCheck(/** @type {string} */ word) {
  british ??= new Typo('en_GB', new TextDecoder().decode(dictionary.aff), new TextDecoder().decode(dictionary.dic));
  return british.check(word);
}

/**
 * A speller: whether a word is spelt right. A word on our list is right as
 * it is written there. One written there in small letters may also start
 * with a capital, or be all capitals, but one written with capitals is
 * right only so, which keeps "Organize PDF" from allowing "organize".
 * @param {ReadonlySet<string>} words
 * @param {(word: string) => boolean} [check] The dictionary.
 */
export function speller(words, check = dictionaryCheck) {
  /** @type {Map<string, boolean>} */
  const known = new Map();
  /** @param {string} word @returns {boolean} */
  const isRight = (word) => {
    const cached = known.get(word);
    if (cached !== undefined) return cached;
    const lower = word.toLowerCase();
    const capitalised = lower.charAt(0).toUpperCase() + lower.slice(1);
    let right =
      words.has(word) ||
      (words.has(lower) && (word === capitalised || word === word.toUpperCase())) ||
      check(word.replaceAll('’', "'"));
    // Offlane’s, the launcher’s: a word with ’s is right if the word is.
    if (!right && /['’]s$/.test(word)) right = isRight(word.slice(0, -2));
    known.set(word, right);
    return right;
  };
  return isRight;
}

/**
 * The words of some prose that aren't spelt right, where they are.
 * @param {string} file
 * @param {string} prose
 * @param {(word: string) => boolean} isRight
 * @returns {Mistake[]}
 */
export function findMistakes(file, prose, isRight) {
  /** @type {Mistake[]} */
  const mistakes = [];
  prose.split('\n').forEach((raw, index) => {
    let line = raw;
    for (const pattern of NOT_PROSE) line = line.replace(pattern, (match) => ' '.repeat(match.length));
    for (const match of line.matchAll(WORD)) {
      const start = match.index ?? 0;
      if (isRight(match[0])) continue;
      // Words joined by hyphens that aren't right together are read one by one.
      let at = start;
      for (const word of match[0].split('-')) {
        // A letter alone is a key or a thing typed; digits are numbers, sizes and formats.
        if (!/\p{N}/u.test(word) && [...word].length > 1 && !isRight(word)) {
          mistakes.push({ file, line: index + 1, column: at + 1, word });
        }
        at += word.length + 1;
      }
    }
  });
  return mistakes;
}

/** Checks every page of the manual and the home page. */
export function spellCheck(/** @type {string} */ root) {
  const list = readWordList(readFileSync(join(root, WORD_LIST), 'utf8'));
  const isRight = speller(list.words);
  /** @type {Mistake[]} */
  const mistakes = [];
  for (const path of listPages(join(root, FILES.content))) {
    const file = `${FILES.content}/${path}`;
    mistakes.push(...findMistakes(file, proseOfPage(readFileSync(join(root, file), 'utf8')), isRight));
  }
  for (const file of SITE_FILES) {
    mistakes.push(...findMistakes(file, proseOfCode(readFileSync(join(root, file), 'utf8'), file), isRight));
  }
  return { mistakes, problems: list.problems };
}

/** Runs the check; gives the exit code. */
export function main(/** @type {string} */ root = process.cwd()) {
  const { mistakes, problems } = spellCheck(root);
  for (const problem of problems) console.log(problem);
  for (const { file, line, column, word } of mistakes) console.log(`${file}:${line}:${column}  ${word}`);
  if (mistakes.length === 0 && problems.length === 0) {
    console.log('No spelling mistakes.');
    return 0;
  }
  if (mistakes.length > 0) {
    console.log(
      `\n${mistakes.length} ${mistakes.length === 1 ? 'word' : 'words'} not in the British English dictionary. ` +
        `Correct each, or, if it is one of ours, add it to ${WORD_LIST}.`,
    );
  }
  return 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exit(main());
}
