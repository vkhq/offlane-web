import type { Shot } from './types';

// Two timers started from the launcher, then the Timers list showing them
// under Running. Their seconds tick, which the runner allows for by leaving
// digits out when it checks the picture held still.
export default {
  id: 'timers',
  window: 'launcher',
  async steps({ openLauncher, type, key, waitFor, run, pause }) {
    for (const timer of ['timer 25m Tea', 'timer 40m Bread']) {
      await openLauncher();
      await type(timer);
      await waitFor('Start Timer for');
      await key('Enter');
      await pause(1000);
    }
    await run('command:timers');
    await waitFor('Running');
    await waitFor('Bread');
    await pause(1200);
  },
} satisfies Shot;
