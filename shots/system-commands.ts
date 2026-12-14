import type { Shot } from './types';

// The launcher with “quit all” typed: Quit All Apps, and the command that
// chooses the apps it leaves open.
export default {
  id: 'system-commands',
  window: 'launcher',
  async steps({ openLauncher, type, waitFor, pause }) {
    await openLauncher();
    await type('quit all');
    await waitFor('Quit All Apps: Apps to Keep');
    await pause(800);
  },
} satisfies Shot;
