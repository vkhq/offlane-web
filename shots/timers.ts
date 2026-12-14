import type { Shot } from '../scripts/shots/types.ts';

// The Timers list with two timers running, started from the launcher.
const shot: Shot = {
  id: 'timers',
  window: 'launcher',
  steps: async (h) => {
    for (const timer of ['Tea 4 min', 'Bread 45 min']) {
      await h.openLauncher();
      await h.type(timer);
      await h.keys('Enter');
      await h.wait(1500);
    }
    await h.run('timers');
    await h.waitFor('Running');
  },
};

export default shot;
