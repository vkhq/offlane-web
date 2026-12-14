import type { Shot } from '../scripts/shots/types.ts';

// The Create Snippet form, filled in but not yet saved.
const shot: Shot = {
  id: 'create-snippet',
  window: 'launcher',
  steps: async (h) => {
    await h.run('create-snippet');
    await h.type('Home address', /^Name/i);
    await h.type('3 Harbour View, Westhaven', /^Text/i);
    await h.type(';home', /^Keyword/i);
  },
};

export default shot;
