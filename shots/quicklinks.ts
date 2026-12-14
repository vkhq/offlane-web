import type { Shot } from '../scripts/shots/types.ts';

// A quicklink found by its alias with a word after it. The quicklink is
// made first through the app's own Create Quicklink form.
const shot: Shot = {
  id: 'quicklinks',
  window: 'launcher',
  steps: async (h) => {
    await h.run('create-quicklink');
    await h.type('Tide times', /^Name/i);
    await h.type('https://example.com/tides?place={query}', /^(Link|URL)/i);
    await h.type('tide', /^Alias/i);
    await h.press(/^Save Quicklink$/);
    await h.wait(1500);
    await h.openLauncher();
    await h.type('tide westhaven');
    await h.waitFor('Tide times');
  },
};

export default shot;
