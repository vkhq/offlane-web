import type { Shot } from '../scripts/shots/types.ts';

// An app chosen in the launcher, with its actions opened by ⌘K.
const shot: Shot = {
  id: 'launcher-actions',
  window: 'launcher',
  steps: async (h) => {
    await h.openLauncher();
    await h.type('safari');
    await h.waitFor('Safari');
    await h.keys('Meta+K');
    await h.waitFor('Reveal in Finder');
  },
};

export default shot;
