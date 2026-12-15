import type { Shot } from './types';

// Reshape Text, run on a few copied lines: the list of reshapes, with the
// result of the first beside it.
export default {
  id: 'reshape-text',
  window: 'launcher',
  async steps({ copy, run, waitFor, pause }) {
    await copy('harbour ferry times\nmorning ferry at ten past nine\nevening ferry at six');
    await run('command:reshape-text');
    await waitFor('Sort Lines');
    await pause(1000);
  },
} satisfies Shot;
