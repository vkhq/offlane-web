import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { Shot } from './types';

const run = promisify(execFile);

// The launcher holding a video, as it does when a file is opened with
// Offlane from Finder: the file as a chip in the search field, and what can
// be done with it listed under Do Now, Open to Adjust and File.
export default {
  id: 'launcher-held-file',
  window: 'launcher',
  files: ['Harbour walk.mp4'],
  async steps({ sample, waitFor, pause }) {
    await run('open', ['-a', 'Offlane', sample('Harbour walk.mp4')]);
    await waitFor('Do Now');
    await waitFor('Open to Adjust');
    await pause(1200);
  },
} satisfies Shot;
