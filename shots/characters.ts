import type { Shot } from './types';

// Character Finder in the launcher, with “boat” typed and the characters
// that match it listed. A search, rather than the first page of emoji: two
// of those come out broken on the Mac the pictures are taken on, drawn by
// an older macOS than the one a person has.
export default {
  id: 'characters',
  window: 'launcher',
  async steps({ openLauncher, type, waitFor, key, pause }) {
    await openLauncher();
    await type('Character Finder');
    await waitFor('Character Finder');
    await key('Enter');
    await waitFor('Smileys');
    await type('boat');
    await pause(2500);
  },
} satisfies Shot;
