import type { Shot } from '../scripts/shots/types.ts';

// The Create Quicklink form, filled in but not yet saved.
const shot: Shot = {
  id: 'create-quicklink',
  window: 'launcher',
  steps: async (h) => {
    await h.run('create-quicklink');
    await h.type('https://example.com/tides?place={query}', /^Link$/i);
    await h.type('tide', /^Alias/i);
  },
};

export default shot;
