import type { Shot } from './types';

// Top opened from the launcher: the apps using the Mac most, live, each
// with what it uses. Nothing is ended.
export default {
  id: 'top',
  window: 'launcher',
  async steps({ openLauncher, type, waitFor, key, pause }) {
    await openLauncher();
    await type('top');
    await waitFor('What each app uses, live');
    await key('Enter');
    await waitFor('Offlane');
    await pause(2500);
  },
} satisfies Shot;
