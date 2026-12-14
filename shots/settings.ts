import type { Shot } from '../scripts/shots/types.ts';

// Settings as it opens, at its first group.
const shot: Shot = {
  id: 'settings',
  window: 'main',
  steps: (h) => h.openLink('offlane://settings'),
};

export default shot;
