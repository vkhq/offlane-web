import type { Shot } from '../scripts/shots/types.ts';

// The Choose Your Toolkits dialog the app shows when it first starts.
const shot: Shot = {
  id: 'choose-your-toolkits',
  window: 'main',
  start: true,
  steps: (h) => h.waitFor('Choose Your Toolkits', { timeout: 30_000 }),
};

export default shot;
