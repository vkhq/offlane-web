import type { Shot } from '../scripts/shots/types.ts';

// Character Finder in the launcher.
const shot: Shot = {
  id: 'characters',
  window: 'launcher',
  steps: async (h) => {
    await h.run('character-finder');
    await h.waitFor(/All Characters/i);
  },
};

export default shot;
