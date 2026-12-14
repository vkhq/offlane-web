import type { Shot } from './types';

// The Recipes page's editor, opened on the ready-made recipe Pictures for
// the Web, as it opens: its three steps with their options and Ask each
// time: choices, and Add a Step… under them. Nothing is saved.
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
