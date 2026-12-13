// How <Keys> reads what an author writes, such as "⌘⇧P", "⌥Space" or
// "⌃X": as the separate keys pressed together, each with the name a screen
// reader says for it. A modifier is always one character, so the keys are
// found by taking modifiers off the front until a key's own name is left.

/** One key, as drawn on its keycap and as spoken. */
export interface Key {
  readonly label: string;
  readonly spoken: string;
}

/** The modifiers, by the symbol macOS shows for each, in menus and here. */
const MODIFIERS: Readonly<Record<string, string>> = {
  '⌘': 'Command',
  '⇧': 'Shift',
  '⌥': 'Option',
  '⌃': 'Control',
};

/** Other keys that are written as a symbol, and the words for them. */
const SYMBOLS: Readonly<Record<string, string>> = {
  '↵': 'Return',
  '⏎': 'Return',
  '↩': 'Return',
  '⌫': 'Delete',
  '⌦': 'Forward Delete',
  '⎋': 'Escape',
  '⇥': 'Tab',
  '⇪': 'Caps Lock',
  '␣': 'Space',
  '↑': 'Up Arrow',
  '↓': 'Down Arrow',
  '←': 'Left Arrow',
  '→': 'Right Arrow',
  '⇞': 'Page Up',
  '⇟': 'Page Down',
  '↖': 'Home',
  '↘': 'End',
  '`': 'Backtick',
  ',': 'Comma',
  '.': 'Full Stop',
  '/': 'Slash',
  '\\': 'Backslash',
  '-': 'Minus',
  '=': 'Equals',
  '[': 'Left Bracket',
  ']': 'Right Bracket',
  ';': 'Semicolon',
  "'": 'Quote',
};

/** Keys written as a word that a screen reader would otherwise spell out
 *  or say wrongly. */
const WORDS: Readonly<Record<string, string>> = {
  esc: 'Escape',
  fn: 'Fn',
};

/** Modifiers written as words, as some authors will, and the symbol each
 *  is drawn with. */
const MODIFIER_WORDS: Readonly<Record<string, string>> = {
  command: '⌘',
  cmd: '⌘',
  shift: '⇧',
  option: '⌥',
  opt: '⌥',
  alt: '⌥',
  control: '⌃',
  ctrl: '⌃',
};

function keyOf(name: string): Key {
  const symbol = SYMBOLS[name];
  if (symbol) return { label: name, spoken: symbol };
  const word = WORDS[name.toLowerCase()];
  if (word) return { label: name, spoken: word };
  // A single letter is shown and said as a capital, as it is on the keyboard.
  if (/^[a-z]$/i.test(name)) return { label: name.toUpperCase(), spoken: name.toUpperCase() };
  return { label: name, spoken: name };
}

/** The keys in one part of what was written, such as "⌘⇧P". */
function keysIn(part: string): Key[] {
  const modifier = MODIFIER_WORDS[part.toLowerCase()];
  if (modifier) return [{ label: modifier, spoken: MODIFIERS[modifier] }];

  const keys: Key[] = [];
  let rest = part;
  // Take each modifier off the front; whatever is left is one key's name.
  // A part that is only a modifier ("⌘") is that modifier alone.
  for (;;) {
    const symbol = Object.keys(MODIFIERS).find((one) => rest.startsWith(one));
    if (!symbol) break;
    keys.push({ label: symbol, spoken: MODIFIERS[symbol] });
    rest = rest.slice(symbol.length);
  }
  if (rest !== '') keys.push(keyOf(rest));
  return keys;
}

/**
 * The keys in what an author wrote: "⌘⇧P" is Command, Shift and P;
 * "⌥Space" is Option and Space. Spaces and plus signs between keys are
 * allowed and dropped ("⌘ K", "Ctrl+X"), except a plus sign written alone,
 * which is the key itself.
 */
export function splitKeys(text: string): Key[] {
  const parts = text
    .trim()
    .split(/\s+|(?<=.)\+(?=.)/u)
    .filter((part) => part !== '');
  return parts.flatMap(keysIn);
}

/** What a screen reader says for the keys, such as "Command Shift P". */
export function spokenKeys(keys: readonly Key[]): string {
  return keys.map(({ spoken }) => spoken).join(' ');
}
