import type { Shot } from '../scripts/shots/types.ts';

// Settings, open at its Tweaks group.
const shot: Shot = {
  id: 'settings-tweaks',
  window: 'main',
  steps: (h) => h.openSettings('tweaks'),
};

export default shot;
