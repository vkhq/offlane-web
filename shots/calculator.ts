import type { Shot } from './types';

// A conversion typed into the launcher, with its answer under Calculator.
export default {
  id: 'calculator',
  window: 'launcher',
  async steps({ openLauncher, type, waitFor, pause }) {
    await openLauncher();
    await type('5 km in miles');
    await waitFor('3.106855961');
    await pause(800);
  },
} satisfies Shot;
