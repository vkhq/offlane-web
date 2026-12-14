import type { Shot } from './types';

// The Recipes page, opened from the sidebar.
export default {
  id: 'recipes',
  window: 'main',
  async steps({ openHome, press, pause }) {
    await openHome();
    await press('Recipes', { exact: true });
    await pause(1500);
  },
} satisfies Shot;
