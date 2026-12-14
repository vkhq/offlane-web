import type { Shot } from './types';

// The launcher with “don’t sleep” typed: Don’t Sleep’s dial, at the time it
// starts at, and Until Something Finishes under it.
export default {
  id: 'stay-awake',
  window: 'launcher',
  async steps({ openLauncher, type, waitFor, pause }) {
    await openLauncher();
    await type("don't sleep");
    await waitFor('Until Something Finishes…');
    await pause(800);
  },
} satisfies Shot;
