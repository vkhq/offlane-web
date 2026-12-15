import type { Shot } from './types';

// The launcher with “half” typed: the commands that put the window in front
// in one half of its screen, or in the middle half.
export default {
  id: 'window-management',
  window: 'launcher',
  async steps({ openLauncher, type, waitFor, pause }) {
    await openLauncher();
    await type('half');
    await waitFor('Left Half');
    await waitFor('Bottom Half');
    await pause(800);
  },
} satisfies Shot;
