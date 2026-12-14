import type { Shot } from '../scripts/shots/types.ts';

// History, listing what the tools have done; taken after the tools' shots.
const shot: Shot = {
  id: 'history',
  window: 'main',
  order: 1,
  steps: (h) => h.openLink('offlane://history'),
};

export default shot;
