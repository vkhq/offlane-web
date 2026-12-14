import type { Shot } from './types';

// The launcher with “left half” typed: the commands that lay out the window
// in front.
export default {
  id: 'window-management',
  window: 'launcher',
  async steps({ openLauncher, type, waitFor, pause }) {
    await openLauncher();
    await type('left half');
    await waitFor('Left Half');
    await pause(800);
  },
} satisfies Shot;
