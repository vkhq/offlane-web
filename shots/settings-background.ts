import type { Shot } from '../scripts/shots/types.ts';

// Settings, open at its Background group.
const shot: Shot = {
  id: 'settings-background',
  window: 'main',
  steps: (h) => h.openSettings('background'),
};

export default shot;
