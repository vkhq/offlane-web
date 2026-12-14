import type { Shot } from '../scripts/shots/types.ts';

// Settings, open at its Background group.
const shot: Shot = {
  id: 'settings-background',
  window: 'main',
  skip: 'its rows show the work of a tool that is off until turned on',
  steps: (h) => h.openSettings('background'),
};

export default shot;
