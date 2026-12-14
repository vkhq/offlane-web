import type { Shot } from '../scripts/shots/types.ts';

// Window commands found by typing where a window should go.
const shot: Shot = {
  id: 'window-management',
  window: 'launcher',
  steps: async (h) => {
    await h.openLauncher();
    await h.type('left half');
  },
};

export default shot;
