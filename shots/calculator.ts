import type { Shot } from '../scripts/shots/types.ts';

// A conversion typed into the launcher, answered as you type.
const shot: Shot = {
  id: 'calculator',
  window: 'launcher',
  steps: async (h) => {
    await h.openLauncher();
    await h.type('5 km in miles');
    await h.waitFor(/mi\b/);
  },
};

export default shot;
