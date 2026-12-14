import type { Shot } from '../scripts/shots/types.ts';

// Settings › Launcher, at its Colour Schemes.
const shot: Shot = {
  id: 'colour-schemes',
  window: 'main',
  steps: async (h) => {
    await h.openSettings('launcher');
    await h.scrollTo('Colour Schemes');
  },
};

export default shot;
