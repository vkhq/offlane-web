import type { Shot } from '../scripts/shots/types.ts';

// Settings › Updates, with the Media toolkit installed, so its row shows
// its version and size.
const shot: Shot = {
  id: 'settings-updates',
  window: 'main',
  needs: ['media'],
  steps: (h) => h.openSettings('updates'),
};

export default shot;
