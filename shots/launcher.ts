import type { Shot } from './types';

// The launcher just opened: its search field, with Suggestions and Commands
// listed under it.
export default {
  id: 'launcher',
  window: 'launcher',
  async steps({ openLauncher, waitFor, pause }) {
    await openLauncher();
    await waitFor('Suggestions');
    await waitFor('Commands');
    await pause(800);
  },
} satisfies Shot;
