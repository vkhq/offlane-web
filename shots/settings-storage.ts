import type { Shot } from '../scripts/shots/types.ts';

// Settings, open at its Storage group.
const shot: Shot = {
  id: 'settings-storage',
  window: 'main',
  steps: (h) => h.openSettings('storage'),
};

export default shot;
