import type { Shot } from '../scripts/shots/types.ts';

// The launcher as it opens, empty, with its suggestions.
const shot: Shot = {
  id: 'launcher',
  window: 'launcher',
  steps: (h) => h.openLauncher(),
};

export default shot;
