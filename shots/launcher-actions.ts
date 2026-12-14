import type { Shot } from './types';

// An app found in the launcher, with its actions open beside it (⌘K): Open
// Application and Reveal in Finder, then Copy Path, Show Info, Set Alias…
// and Set Hotkey…. The app is one every Mac has.
export default {
  id: 'launcher-actions',
  window: 'launcher',
  async steps({ openLauncher, type, waitFor, key, pause }) {
    await openLauncher();
    await type('chess');
    await waitFor('Chess');
    await key('Meta+k');
    await waitFor('Open Application');
    await pause(800);
  },
} satisfies Shot;
