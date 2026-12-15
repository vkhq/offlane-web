import type { Shot } from './types';

// A folder rule being made, on the Recipes page's Folder Rules tab: its
// sentence set to look for pictures and run Pictures for the Web, before a
// folder is chosen. The recipe is saved first, so the rule has one to run;
// taken after the other pictures, so that no other shows the recipe.
export default {
  id: 'folder-rules',
  window: 'main',
  last: true,
  async steps({ page, openHome, press, waitFor, pause }) {
    await openHome();
    await press('Recipes', { exact: true });
    await waitFor('New Recipe');
    await press('Pictures for the Web');
    await press('Save Recipe');
    await waitFor('Done');
    await press('Done', { exact: true });
    await waitFor('Export…');
    await press('Folder Rules', { exact: true });
    await press('New Rule');
    await waitFor('New Folder Rule');
    await page.selectOption('select[aria-label="Kind of File"]', { label: 'a picture' });
    await page.selectOption('select[aria-label="Recipe"]', { label: 'Pictures for the Web' });
    await pause(1500);
  },
} satisfies Shot;
