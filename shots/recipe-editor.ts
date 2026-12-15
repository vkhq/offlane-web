import type { Shot } from './types';

// The steps of the ready-made recipe Pictures for the Web, in the Recipes
// page's editor as it opens: each step with its options and its Ask each
// time: choices. Only the list of steps is taken, as the editor can open
// scrolled a little, under its name. Nothing is saved.
export default {
  id: 'recipe-editor',
  window: 'main',
  crop: 'ol[aria-label="Steps"]',
  async steps({ openHome, press, waitFor, pause }) {
    await openHome();
    await press('Recipes', { exact: true });
    await waitFor('New Recipe');
    await press('Pictures for the Web');
    await waitFor('Save Recipe');
    await pause(1500);
  },
} satisfies Shot;
