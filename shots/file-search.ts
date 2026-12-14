import type { Shot } from '../scripts/shots/types.ts';

// Files found by name, after the f prefix: the sample invoice is one.
const shot: Shot = {
  id: 'file-search',
  window: 'launcher',
  files: ['Invoice 1042.pdf'],
  steps: async (h) => {
    await h.openLauncher();
    await h.type('f invoice');
    await h.waitFor('Invoice 1042', { timeout: 60_000 });
  },
};

export default shot;
