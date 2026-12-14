import type { Shot } from '../scripts/shots/types.ts';

// Settings, open at its Launcher group.
const shot: Shot = {
  id: 'settings-launcher',
  window: 'main',
  steps: (h) => h.openSettings('launcher'),
};

export default shot;
