import type { Shot } from '../scripts/shots/types.ts';

// A copy of a built-in colour scheme open to be changed, in Settings ›
// Launcher. It is left unsaved.
const shot: Shot = {
  id: 'colour-schemes-editor',
  window: 'main',
  skip: 'its preview of the launcher shows Couldn’t Finish on the runner',
  steps: async (h) => {
    await h.openSettings('launcher');
    await h.scrollTo('Colour Schemes');
    await h.press('Duplicate and Edit');
    await h.waitFor('Panel Tint');
    await h.scrollTo('Set to Edit');
  },
};

export default shot;
