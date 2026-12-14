import type { Shot } from './types';

// Offlane's main window on Home, with its tools listed by group.
export default {
  id: 'main-window',
  window: 'main',
  async steps({ openHome, waitFor, pause }) {
    await openHome();
    await waitFor('Video');
    await waitFor('Audio');
    await pause(800);
  },
} satisfies Shot;
