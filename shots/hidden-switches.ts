import type { Shot } from './types';

// Hidden Switches opened from the launcher: the list of switches, each
// saying whether it is on and what it does, Show the Hidden Dock at Once
// first. Nothing is changed.
export default {
  id: 'hidden-switches',
  window: 'launcher',
  async steps({ openLauncher, type, waitFor, key, pause }) {
    await openLauncher();
    await type('hidden switches');
    await waitFor('Hidden Switches…');
    await key('Enter');
    await waitFor('Show the Hidden Dock at Once');
    await pause(800);
  },
} satisfies Shot;
