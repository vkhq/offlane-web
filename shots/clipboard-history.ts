import type { Shot } from '../scripts/shots/types.ts';

// Clipboard History with a few things copied: it is turned on in Settings
// first, as it is off until then, and the copies are made one by one so
// that the app keeps each.
const shot: Shot = {
  id: 'clipboard-history',
  window: 'launcher',
  files: ['Harbour.jpg'],
  steps: async (h) => {
    await h.openSettings('launcher');
    await h.turn('Keep Clipboard History', true);
    await h.copy({ text: 'https://example.com/tide-times' });
    await h.copy({ picture: 'Harbour.jpg' });
    await h.copy({ text: '#2F6FEB' });
    await h.copy({ text: '3 Harbour View, Westhaven' });
    await h.copy({ text: 'Bring the seed trays to the garden at ten on Thursday.' });
    await h.run('clipboard-history');
    await h.waitFor('Bring the seed trays');
  },
};

export default shot;
