import type { Shot } from '../scripts/shots/types.ts';

// Settings › Launcher, at its Colour Schemes.
const shot: Shot = {
  id: 'colour-schemes',
  window: 'main',
  skip: 'its preview of the launcher shows Couldn’t Finish on the runner',
  steps: async (h) => {
    await h.openSettings('launcher');
    await h.scrollTo('Colour Schemes');
  },
};

export default shot;
