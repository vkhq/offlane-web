import { execFile } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

// Some tools are off until a person turns them on: their manifest has
// `enabledBy`. The docs leave them out entirely, so no picture may show
// one. Their ids and names are read here from the installed app, held in
// memory only, and never printed or written anywhere: a picture that
// shows one is refused without saying which.

const run = promisify(execFile);

export interface Hidden {
  ids: Set<string>;
  names: string[];
  /** Where the manifests were found, for the log, with nothing that names a tool. */
  found: string;
}

const PLACES = ['/Applications/Offlane.app', join(homedir(), 'Library/Application Support/Offlane'), join(homedir(), 'Library/Application Support/offlane')];

/** Every object in a JSON value that has an `enabledBy` key. */
function withEnabledBy(value: unknown, into: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(value)) for (const item of value) withEnabledBy(item, into);
  else if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if ('enabledBy' in record) into.push(record);
    for (const item of Object.values(record)) withEnabledBy(item, into);
  }
  return into;
}

/**
 * The text around each `"enabledBy"` in a file that isn't JSON, such as a
 * script bundle: the manifest it sits in is read from the nearest `id` and
 * `name` before it.
 */
function fromText(text: string): { id?: string; name?: string }[] {
  const found: { id?: string; name?: string }[] = [];
  for (const match of text.matchAll(/["']?enabledBy["']?\s*:/g)) {
    const before = text.slice(Math.max(0, match.index - 4000), match.index);
    const ids = [...before.matchAll(/["']?id["']?\s*:\s*["']([a-z0-9-]+)["']/g)];
    const names = [...before.matchAll(/["']?(?:name|title)["']?\s*:\s*["']([^"'\n]{2,60})["']/g)];
    found.push({ id: ids.at(-1)?.[1], name: names.at(-1)?.[1] });
  }
  return found;
}

/** Finds the tools that are off until turned on, from the installed app. */
export async function findHidden(): Promise<Hidden> {
  const hidden: Hidden = { ids: new Set(), names: [], found: '' };
  const files: string[] = [];
  for (const place of PLACES) {
    try {
      statSync(place);
    } catch {
      continue;
    }
    // grep exits with 1 when nothing matches, which isn't a failure here.
    const { stdout } = await run('grep', ['-rla', '--', '"enabledBy"', place], { maxBuffer: 1 << 24 }).catch(
      (error: { stdout?: string }) => ({ stdout: error.stdout ?? '' }),
    );
    files.push(...stdout.split('\n').filter(Boolean));
  }
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    let entries: { id?: string; name?: string }[];
    try {
      entries = withEnabledBy(JSON.parse(text)).map((record) => ({
        id: typeof record.id === 'string' ? record.id : undefined,
        name: typeof record.name === 'string' ? record.name : typeof record.title === 'string' ? record.title : undefined,
      }));
    } catch {
      entries = fromText(text);
    }
    for (const { id, name } of entries) {
      if (id) hidden.ids.add(id);
      if (name && !hidden.names.includes(name)) hidden.names.push(name);
    }
  }
  // The log says where and how many, with the last two parts of each path
  // (which may be a tool's folder and file) left out.
  const places = [...new Set(files.map((file) => file.split('/').slice(0, -2).join('/').replace(homedir(), '~')))];
  hidden.found = `${files.length} file(s) mention enabledBy, in ${places.join(', ') || 'no folder'}; ${hidden.ids.size} id(s) and ${hidden.names.length} name(s) read`;
  return hidden;
}

/** Whether text mentions any of the hidden tools, by id or name. */
export function mentionsHidden(text: string, hidden: Hidden): boolean {
  const lower = text.toLowerCase();
  return hidden.names.some((name) => lower.includes(name.toLowerCase())) || [...hidden.ids].some((id) => lower.includes(id));
}

/** Text with every hidden tool's id and name blotted out, for debugging files. */
export function redact(text: string, hidden: Hidden): string {
  let out = text;
  for (const word of [...hidden.names, ...hidden.ids]) {
    out = out.replace(new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '▇▇▇');
  }
  return out;
}
