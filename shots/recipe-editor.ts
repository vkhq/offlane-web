import type { Shot } from './types';

// The Recipes page's editor, opened on the ready-made recipe Pictures for
// the Web: its name and its steps with their options. Nothing is saved.
export default {
  id: 'recipe-editor',
  window: 'main',
  async steps({ page, openHome, press, waitFor, pause }) {
    await openHome();
    await press('Recipes', { exact: true });
    await waitFor('New Recipe');
    await press('Pictures for the Web');
    await waitFor('Save Recipe');
    // The editor can open scrolled down a little; it is put back at the top
    // so the recipe's name shows whole.
    await page.evaluate(() => {
      for (const element of document.querySelectorAll('*')) {
        if (element.scrollTop > 0) element.scrollTop = 0;
      }
    });
    await pause(1500);
  },
} satisfies Shot;
