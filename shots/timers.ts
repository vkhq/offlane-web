import type { Shot } from '../scripts/shots/types.ts';

// The Timers list with two timers running, started from the launcher.
const shot: Shot = {
  id: 'timers',
  window: 'launcher',
  steps: async (h) => {
    for (const timer of ['timer 4 min tea', 'timer 45 min bread']) {
      await h.openLauncher();
      await h.type(timer);
      await h.keys('Enter');
      await h.wait(1500);
    }
    await h.run('timers');
    await h.waitFor(/bread/i);
  },
};

export default shot;
