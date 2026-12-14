import type { Shot } from './types';

// History, with the runs of the tools taken before it listed by day.
export default {
  id: 'history',
  window: 'main',
  last: true,
  async steps({ openHistory, waitFor, pause }) {
    await openHistory();
    await waitFor('Compress Images');
    await pause(1500);
  },
} satisfies Shot;
