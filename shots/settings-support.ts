import type { Shot } from '../scripts/shots/types.ts';

// Settings, open at its Support group.
const shot: Shot = {
  id: 'settings-support',
  window: 'main',
  steps: (h) => h.openSettings('support'),
};

export default shot;
