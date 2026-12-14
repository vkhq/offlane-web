import type { Shot } from './types';

// The launcher with “comp” typed: the Compress tools under Results, and
// Use “comp” with… at the foot of the list.
export default {
  id: 'launcher-search',
  window: 'launcher',
  async steps({ openLauncher, type, waitFor, pause }) {
    await openLauncher();
    await type('comp');
    await waitFor('Compress PDF');
    await pause(800);
  },
} satisfies Shot;
