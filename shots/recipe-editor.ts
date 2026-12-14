import type { Shot } from './types';

// The Recipes page's editor, opened on the ready-made recipe Pictures for
// the Web: its name, three steps with their options, how its results are
// saved, the Finder switch and Try It. Nothing is saved.
export default {
  id: 'recipe-editor',
  window: 'main',
  async steps({ openHome, press, waitFor, pause }) {
    await openHome();
    await press('Recipes', { exact: true });
    await waitFor('New Recipe');
    await press('Pictures for the Web');
    await waitFor('Save Recipe');
    await pause(1500);
  },
} satisfies Shot;
