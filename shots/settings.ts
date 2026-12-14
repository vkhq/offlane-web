import type { Shot } from '../scripts/shots/types.ts';

// Settings, open at Shortcuts, a short group that fits in the window.
const shot: Shot = {
  id: 'settings',
  window: 'main',
  steps: (h) => h.openSettings('shortcuts'),
};

export default shot;
