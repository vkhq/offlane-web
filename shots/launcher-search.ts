import type { Shot } from '../scripts/shots/types.ts';

// The launcher finding tools as you type: the three Compress tools.
const shot: Shot = {
  id: 'launcher-search',
  window: 'launcher',
  steps: async (h) => {
    await h.openLauncher();
    await h.type('comp');
    await h.waitFor('Compress Video');
  },
};

export default shot;
