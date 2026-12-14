import type { Shot } from '../scripts/shots/types.ts';

// Recipes, from the sidebar.
const shot: Shot = {
  id: 'recipes',
  window: 'main',
  steps: (h) => h.press('Recipes'),
};

export default shot;
