import type { Shot } from '../scripts/shots/types.ts';

// Settings, open at its Storage group.
const shot: Shot = {
  id: 'settings-storage',
  window: 'main',
  skip: 'its first row describes the work of a tool that is off until turned on',
  steps: (h) => h.openSettings('storage'),
};

export default shot;
