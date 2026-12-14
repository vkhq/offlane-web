import type { Shot } from '../scripts/shots/types.ts';

// Settings, open at Keys and Names.
const shot: Shot = {
  id: 'settings-keys-and-names',
  window: 'main',
  steps: (h) => h.openSettings('keys-and-names'),
};

export default shot;
