import type { Shot } from '../scripts/shots/types.ts';

// Files found by name, after the f prefix: the sample invoice is one.
const shot: Shot = {
  id: 'file-search',
  window: 'launcher',
  files: ['Invoice 1042.pdf'],
  steps: async (h) => {
    await h.openLauncher();
    await h.type('f invoice');
    // The first search asks which folders may be listed: the home folder
    // is enough, as the samples have a copy there.
    if (await h.shows('Home Folder Only')) await h.press('Home Folder Only');
    await h.waitFor('Invoice 1042', { timeout: 60_000 });
    // Then it lists the home folder, saying how far it has got.
    await h.waitGone(/so far$/m, { timeout: 5 * 60_000 });
  },
};

export default shot;
