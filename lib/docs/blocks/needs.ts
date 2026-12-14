// What <Needs> says, as the parts of one line: "Needs macOS 26 or later ·
// Media toolkit · Accessibility". Authors write the short names the app
// uses (media, input-monitoring), which are turned into words here.

export interface NeedsProps {
  /** The oldest macOS that can do it, such as "26" or "15.2". */
  readonly macos?: string | number;
  /** The toolkit, or toolkits, it downloads: "media", or "media, speech". */
  readonly toolkit?: string | readonly string[];
  /** The permission, or permissions, it needs: "accessibility". */
  readonly permission?: string | readonly string[];
}

/** Words that a name's capitals alone wouldn't get right. */
const NAMES: Readonly<Record<string, string>> = {
  ocr: 'OCR',
  'input-monitoring': 'Input Monitoring',
  'screen-recording': 'Screen Recording',
  'full-disk-access': 'Full Disk Access',
};

/** "input-monitoring" as "Input Monitoring". */
function words(name: string): string {
  const known = NAMES[name.toLowerCase()];
  if (known) return known;
  return name
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');
}

/** A list written as "a, b" or given as an array, as its names. */
function names(value: string | readonly string[] | undefined): string[] {
  if (value === undefined) return [];
  const list = typeof value === 'string' ? value.split(',') : value;
  return list.map((name) => name.trim()).filter(Boolean);
}

/** The parts of the line, in order: macOS, then toolkits, then permissions. */
export function needsParts({ macos, toolkit, permission }: NeedsProps): string[] {
  const parts: string[] = [];
  if (macos !== undefined && String(macos).trim() !== '') {
    parts.push(`macOS ${String(macos).trim()} or later`);
  }
  for (const name of names(toolkit)) parts.push(`${words(name)} toolkit`);
  for (const name of names(permission)) parts.push(words(name));
  return parts;
}
