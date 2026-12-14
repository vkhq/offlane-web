import type { Shot } from './types';

// The launcher with “read it aloud” typed: the Read Aloud row that reads
// what is selected, or else copied, with the reading commands near it.
export default {
  id: 'read-aloud',
  window: 'launcher',
  async steps({ openLauncher, type, waitFor, pause }) {
    await openLauncher();
    await type('read it aloud');
    await waitFor('What you selected, or else copied');
    await pause(800);
  },
} satisfies Shot;
