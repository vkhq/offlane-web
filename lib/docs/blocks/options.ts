import type { Feature, FeatureOption } from '../features';

// What <Options> shows for a tool: each of its options as one row, in plain
// words, made from content/features.json alone, so the table can never say
// something the app doesn't. The kinds are the core's (shared/tools.ts).

/** One row of the table. */
export interface OptionRow {
  readonly key: string;
  readonly label: string;
  /** What can be chosen, such as "White, Mist or Black" or "On or off". */
  readonly offers: string;
  /** What it is set to before anyone changes it, such as "Medium". */
  readonly startsAs: string;
  /** A fixed line the tool shows rather than something to choose (the
   *  core's 'info' kind): `offers` holds what it says, and the row has no
   *  starting value. */
  readonly fixed: boolean;
}

/**
 * Options that the tool's own editor sets on the file, such as a crop's
 * edges or a PDF's page plan. They are never in the tool's options bar, so
 * they are left out of the table too: the page describes the editor.
 */
const SET_IN_EDITOR = new Set(['editor', 'editorList', 'plan']);

/** Whether an option is one the table lists. */
export function isListed(option: Pick<FeatureOption, 'kind'>): boolean {
  return !SET_IN_EDITOR.has(option.kind);
}

/** "a, b or c". */
function either(choices: readonly string[]): string {
  if (choices.length <= 1) return choices.join('');
  return `${choices.slice(0, -1).join(', ')} or ${choices.at(-1)}`;
}

/** What an option of each kind offers, where its choices don't say. */
const OFFERS: Readonly<Record<string, string>> = {
  toggle: 'On or off',
  checkbox: 'On or off',
  text: 'Any text',
  password: 'A password',
  number: 'A number',
  slider: 'A percentage, on a slider',
  colour: 'Any colour',
  file: 'A file you choose',
  macChoice: 'A language this Mac can work in',
  engine: 'The engine that does the work',
  hotkey: 'A keyboard shortcut',
  tags: 'A list of apps',
};

/** What an option starts as when it starts with nothing. */
const EMPTY: Readonly<Record<string, string>> = {
  // An engine left unset runs on the first one that can; a language left
  // unset is worked out by the Mac or taken from the reader's own.
  engine: 'Chosen for you',
  macChoice: 'Chosen for you',
  text: 'Blank',
  password: 'None',
  file: 'None',
  hotkey: 'None',
  tags: 'None',
};

function offers(option: FeatureOption): string {
  if (option.choices && option.choices.length > 0) return either(option.choices);
  return OFFERS[option.kind] ?? 'Set in the tool';
}

function startsAs(option: FeatureOption): string {
  const { kind, value } = option;
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  if (value === undefined || value === null || value === '') return EMPTY[kind] ?? 'Not set';
  if (kind === 'slider' && typeof value === 'number') return `${value}%`;
  if (kind === 'colour' && typeof value === 'string') return value.toUpperCase();
  if (typeof value === 'number' || typeof value === 'string') return String(value);
  return 'Not set';
}

/** The rows of a tool's options table, in the order the tool shows them. */
export function optionRows(feature: Pick<Feature, 'options'>): OptionRow[] {
  return (feature.options ?? []).filter(isListed).map((option) => {
    if (option.kind === 'info') {
      return {
        key: option.key,
        label: option.label,
        offers: typeof option.value === 'string' && option.value !== '' ? option.value : 'Shown by the tool',
        startsAs: '',
        fixed: true,
      };
    }
    return {
      key: option.key,
      label: option.label,
      offers: offers(option),
      startsAs: startsAs(option),
      fixed: false,
    };
  });
}

/**
 * Checks the names an author gave <Option> children against the tool's
 * options, throwing on one that the table doesn't list, so that a renamed
 * or misspelt option stops the build rather than losing its sentence.
 */
export function checkOptionNames(tool: string, names: readonly string[], rows: readonly OptionRow[]): void {
  const keys = new Set(rows.map(({ key }) => key));
  for (const name of names) {
    if (!keys.has(name)) {
      const known = [...keys].join(', ') || 'none';
      throw new Error(
        `<Option name=${JSON.stringify(name)}> is in <Options tool=${JSON.stringify(tool)}>, which has no such option in its table (it has: ${known}).`,
      );
    }
  }
}
