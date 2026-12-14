import { gunzipSync } from 'node:zlib';

// Some tools are off until a person turns them on: their manifest has
// `enabledBy`. The docs leave them out entirely, so no picture may show
// one. Their manifests are read here from the core's release package (each
// tool's tools/<group>/<id>/manifest.ts), and their ids and names are held
// in memory only and never printed or written anywhere: a picture that
// shows one is refused without saying which.

export interface Hidden {
  ids: Set<string>;
  names: string[];
  /** What was read, for the log, with nothing that names a tool. */
  found: string;
}

/**
 * Every file in a .tgz whose path matches, by its path. Plain tar: 512-byte
 * headers, each followed by its file, with GNU and pax long names.
 */
function filesFromTgz(tgz: Buffer, wanted: RegExp): Map<string, string> {
  const tar = gunzipSync(tgz);
  const files = new Map<string, string>();
  let longName: string | undefined;
  for (let at = 0; at + 512 <= tar.length; ) {
    const header = tar.subarray(at, at + 512);
    if (header.every((byte) => byte === 0)) break;
    const field = (start: number, length: number) => header.subarray(start, start + length).toString('utf8').replace(/\0[^]*$/, '');
    const size = Number.parseInt(field(124, 12).trim() || '0', 8);
    const type = field(156, 1);
    const prefix = field(345, 155);
    const name = longName ?? (prefix ? `${prefix}/${field(0, 100)}` : field(0, 100));
    const body = tar.subarray(at + 512, at + 512 + size);
    longName = undefined;
    if (type === 'L') longName = body.toString('utf8').replace(/\0[^]*$/, '');
    else if (type === 'x') longName = /\d+ path=([^\n]*)\n/.exec(body.toString('utf8'))?.[1];
    else if ((type === '0' || type === '') && wanted.test(name)) files.set(name, body.toString('utf8'));
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

/** A manifest's own field, written as `key: 'value'`. */
const field = (source: string, key: string) => new RegExp(`\\b${key}\\s*:\\s*(['"\`])(.+?)\\1`).exec(source)?.[2];

/** Finds the tools that are off until turned on, from the core's release. */
export async function findHidden(coreVersion: string): Promise<Hidden> {
  const url = `https://github.com/vkhq/offlane-core/releases/download/v${coreVersion}/offlane-core-${coreVersion}.tgz`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`the core's release package couldn't be read (${response.status})`);
  const manifests = filesFromTgz(Buffer.from(await response.arrayBuffer()), /^package\/tools\/[^/]+\/[^/]+\/manifest\.ts$/);
  if (manifests.size === 0) throw new Error("the core's release package has no tools' manifests in it");
  const hidden: Hidden = { ids: new Set(), names: [], found: '' };
  for (const source of manifests.values()) {
    if (!/\benabledBy\s*:/.test(source)) continue;
    const id = field(source, 'id');
    const name = field(source, 'name');
    const by = field(source, 'enabledBy');
    // A manifest that can't be read is a reason to stop, not to guess.
    if (!id || !name || !by) throw new Error("a manifest with enabledBy couldn't be read for its id, name and what turns it on");
    hidden.ids.add(id);
    // What turns it on is left out of the docs with it.
    hidden.names.push(name, by);
  }
  hidden.found = `the core ${coreVersion} has ${manifests.size} tools, ${hidden.ids.size} of them off until turned on`;
  return hidden;
}

/** Letters and digits only, in lower case, so that spaces and hyphens don't hide a match. */
const squeeze = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** Whether text mentions any of the hidden tools, by id or name, however it is spaced or hyphenated. */
export function mentionsHidden(text: string, hidden: Hidden): boolean {
  const squeezed = squeeze(text);
  return [...hidden.names, ...hidden.ids].some((word) => squeezed.includes(squeeze(word)));
}

/** Text with every hidden tool's id and name blotted out, for debugging files. */
export function redact(text: string, hidden: Hidden): string {
  let out = text;
  for (const word of [...hidden.names, ...hidden.ids]) {
    // Each letter may be followed by spaces or hyphens, as mentionsHidden allows.
    const loose = [...squeeze(word)].map((letter) => letter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s\\-_.]*');
    out = out.replace(new RegExp(loose, 'giu'), '▇▇▇');
  }
  return out;
}
