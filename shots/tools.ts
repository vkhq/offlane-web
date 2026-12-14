import { readdirSync, readFileSync } from 'node:fs';
import type { Helpers, Shot } from '../scripts/shots/types.ts';

// Two shots for every tool in content/features.json: tool:<id>, the tool's
// page with a sample file in it, and tool:<id>-result, the same page once
// the tool has finished. Most tools take the same recipe; what differs is
// in RECIPES below. A tool with a shot file of its own (shots/<tool id>.ts)
// is left out here, so that file decides how it is taken.

interface Feature {
  id: string;
  kind: string;
  name: string;
  needs?: string[];
}

interface Recipe {
  /** Sample files to open the tool with, from shots/samples. */
  files: string[];
  /** What to set before the tool can run, such as a password. */
  prepare?: (helpers: Helpers) => Promise<void>;
  /** Why the finished tool can't be shown on the runner, if it can't. */
  noResult?: string;
  /** Why the tool's page can't be shown on the runner, if it can't; then neither shot is taken. */
  noPage?: string;
  /** Toolkits it needs to show its files, beyond what its feature says. */
  needs?: string[];
}

const PHOTOS = ['Hills at dusk.jpg', 'Harbour.jpg', 'Desk.jpg'];
const VIDEO = ['Harbour walk.mp4'];

const RECIPES: Record<string, Recipe> = {
  'add-backdrop': { files: ['Harbour.jpg'] },
  'add-page-numbers': { files: ['Quarterly report.pdf'] },
  'add-password': {
    files: ['Invoice 1042.pdf'],
    prepare: async (h) => {
      await h.type('harbour-gate-41', /^New Password/i);
      await h.type('harbour-gate-41', /^Repeat Password/i);
    },
  },
  'add-watermark': { files: ['Lease 2026.pdf'] },
  'batch-rename': { files: PHOTOS, noResult: 'it renames the sample files themselves, which the other shots open' },
  // It opens without the Media toolkit, but can't show its video then.
  'burn-in-subtitles': { files: [...VIDEO, 'Harbour walk.srt'], needs: ['media'] },
  'change-aspect-ratio': { files: VIDEO },
  'change-speed': { files: VIDEO },
  'clean-up-audio': { files: ['Voice memo.m4a'] },
  'compress-images': { files: PHOTOS },
  'compress-pdf': { files: ['Quarterly report.pdf'] },
  'compress-video': { files: VIDEO },
  'convert-audio': { files: ['Evening tune.m4a'] },
  'convert-images': { files: PHOTOS },
  'convert-video': { files: VIDEO },
  'create-archive': { files: [...PHOTOS, 'Meeting notes.txt'], noPage: 'a link can’t open it with files, which are added from Finder' },
  'crop-pdf': { files: ['Invoice 1042.pdf'] },
  'crop-video': { files: VIDEO },
  'cut-by-words': { files: ['Voice memo.m4a'] },
  'cut-silences': { files: ['Voice memo.m4a'] },
  'delete-pages': { files: ['Lease 2026.pdf'], noResult: 'a page has to be marked first, which is clearer shown by hand' },
  'easier-to-follow': { files: VIDEO },
  'extract-archive': { files: ['Holiday photos.zip'], noPage: 'a link can’t open it with files, which are added from Finder' },
  'extract-audio': { files: VIDEO },
  'extract-pages': { files: ['Lease 2026.pdf'], noResult: 'a page has to be marked first, which is clearer shown by hand' },
  'extract-text': { files: ['Recipe card.jpg'] },
  'images-to-pdf': { files: PHOTOS, noPage: 'its pages are still blank on the runner, however long it is given' },
  'mark-up-image': { files: ['Desk.jpg'] },
  'merge-pdfs': { files: ['Invoice 1042.pdf', 'Quarterly report.pdf'] },
  'merge-videos': { files: [...VIDEO, 'Hills at dusk.mp4'] },
  'mute-video': { files: VIDEO },
  'organize-pdf': { files: ['Quarterly report.pdf'], noResult: 'a page has to be moved or turned first, which is clearer shown by hand' },
  'pdf-to-images': { files: ['Quarterly report.pdf'] },
  'record-audio': { files: [], noResult: 'the runner has no microphone to record from' },
  'record-screen': { files: [], noPage: 'it runs from the launcher, and a recording needs Screen Recording to be allowed, which the runner can’t do' },
  'redact-pdf': { files: ['Invoice 1042.pdf'] },
  'remove-background': { files: ['Fern.jpg'] },
  'remove-metadata': { files: ['Hills at dusk.jpg'] },
  'remove-password': { files: ['Lease 2026 (locked).pdf'], prepare: (h) => h.type('harbour', /password/i) },
  'remove-pdf-metadata': { files: ['Quarterly report.pdf'] },
  'replace-audio': { files: [...VIDEO, 'Evening tune.m4a'], needs: ['media'] },
  'resize-images': { files: PHOTOS },
  'resize-video': { files: VIDEO },
  'rotate-images': { files: PHOTOS },
  'rotate-video': { files: VIDEO },
  'sign-pdf': { files: ['Lease 2026.pdf'] },
  'split-pdf': { files: ['Lease 2026.pdf'] },
  summarize: { files: ['Quarterly report.pdf'], noPage: 'it needs Apple Intelligence, which the runner hasn’t got' },
  transcribe: { files: ['Voice memo.m4a'], noPage: 'its macOS engine needs a newer macOS than the runner’s' },
  translate: { files: ['Harbour walk.srt'], noPage: 'its languages have to be downloaded in System Settings first' },
  'trim-audio': { files: ['Evening tune.m4a'] },
  'trim-video': { files: VIDEO },
  'video-to-gif': { files: VIDEO },
};

/** Presses the first of several buttons that is there, trying each briefly. */
async function pressFirst(helpers: Helpers, choices: (string | RegExp)[]): Promise<void> {
  for (const choice of choices) {
    try {
      await helpers.press(choice, { timeout: 1500 });
      return;
    } catch {
      // Not this one; try the next.
    }
  }
  throw new Error(`there was no button to run the tool (tried ${choices.join(', ')})`);
}

/** Words a tool's page shows once it has finished. */
const DONE = /Show in Finder|What[’']s next\?|Reveal in Finder|Open File|Saved\b/i;

/**
 * Runs the tool on its page and waits for it to finish. ⌘↵ runs whichever
 * tool's page is open, whatever its button says; the button is pressed if
 * that doesn't start it.
 */
async function finish(helpers: Helpers, name: string): Promise<void> {
  await helpers.keys('Meta+Enter');
  try {
    await helpers.waitFor(DONE, { timeout: 45_000 });
    return;
  } catch {
    // Still going, or it didn't start.
  }
  if (!(await helpers.shows(/^(Cancel|Stop)$/))) {
    const verb = name.split(' ')[0];
    await pressFirst(helpers, [name, verb, 'Start', 'Run', 'Save']);
  }
  await helpers.waitFor(DONE, { timeout: 2 * 60_000 });
}

const features = (JSON.parse(readFileSync(new URL('../content/features.json', import.meta.url), 'utf8')) as { features: Feature[] }).features;
const ownFiles = new Set(readdirSync(new URL('.', import.meta.url)).map((file) => file.replace(/\.ts$/, '')));

const shots: Shot[] = features
  .filter((feature) => feature.kind === 'tool')
  .flatMap((feature) => {
    const tool = feature.id.slice('tool:'.length);
    if (ownFiles.has(tool)) return [];
    const recipe = RECIPES[tool] ?? { files: [] };
    // Only the Media toolkit can be installed on the runner; the others
    // are parts of macOS it has or hasn't.
    const needs = feature.needs?.includes('media') || recipe.needs?.includes('media') ? ['media'] : [];
    const open = async (helpers: Helpers) => {
      await helpers.openTool(tool, recipe.files);
      await recipe.prepare?.(helpers);
    };
    const page: Shot = { id: feature.id, window: 'main', files: recipe.files, needs, skip: recipe.noPage, steps: open };
    const result: Shot = {
      id: `${feature.id}-result`,
      window: 'main',
      files: recipe.files,
      needs,
      skip: recipe.noPage ?? recipe.noResult,
      steps: async (helpers) => {
        await open(helpers);
        await finish(helpers, feature.name);
      },
    };
    return [page, result];
  });

export default shots;
