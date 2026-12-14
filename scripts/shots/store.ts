import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The pictures kept: public/shots/<id>.<hash>.webp, listed with their
// sizes in content/shots.json (the format lib/docs/shots.ts reads). The
// hash is of the file, so a changed picture gets a new name and is never
// served from a browser's old copy.

export interface Entry {
  file: string;
  width: number;
  height: number;
  app: string;
}

export type Entries = Record<string, Entry>;

/** What a run changed, for the job that commits it to apply on the branch. */
export interface Changes {
  set: Entries;
  /** Ids taken out of content/shots.json. */
  drop: string[];
  /** Files taken out of public/shots. */
  remove: string[];
}

export class Store {
  readonly root: string;
  readonly entries: Entries;
  readonly changes: Changes = { set: {}, drop: [], remove: [] };

  constructor(root: string) {
    this.root = root;
    const file = join(root, 'content/shots.json');
    this.entries = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Entries) : {};
  }

  /** The picture kept for an id now, if there is one and its file is there. */
  current(id: string): Buffer | null {
    const entry = this.entries[id];
    if (!entry) return null;
    const path = join(this.root, 'public/shots', entry.file);
    return existsSync(path) ? readFileSync(path) : null;
  }

  /** Keeps a new picture for an id, removing the file it replaces. */
  put(id: string, webp: Buffer, size: { width: number; height: number }, app: string): Entry {
    const hash = createHash('sha256').update(webp).digest('hex').slice(0, 10);
    // The colon in a tool's id is written as -, since some places refuse it
    // in a file's name.
    const entry: Entry = { file: `${id.replace(/:/g, '-')}.${hash}.webp`, ...size, app };
    writeFileSync(join(this.root, 'public/shots', entry.file), webp);
    const old = this.entries[id];
    if (old && old.file !== entry.file) {
      rmSync(join(this.root, 'public/shots', old.file), { force: true });
      this.changes.remove.push(old.file);
    }
    this.entries[id] = entry;
    this.changes.set[id] = entry;
    return entry;
  }

  /** Takes a picture out, with its file. */
  drop(id: string): void {
    const old = this.entries[id];
    if (!old) return;
    rmSync(join(this.root, 'public/shots', old.file), { force: true });
    this.changes.remove.push(old.file);
    this.changes.drop.push(id);
    delete this.entries[id];
  }

  /** Writes content/shots.json, its ids in order, as Prettier would lay it out. */
  save(): void {
    writeFileSync(join(this.root, 'content/shots.json'), format(this.entries));
  }
}

export function format(entries: Entries): string {
  const sorted = Object.fromEntries(Object.keys(entries).sort().map((id) => [id, entries[id]]));
  return `${JSON.stringify(sorted, null, 2)}\n`;
}
