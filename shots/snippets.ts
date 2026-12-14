import type { Shot } from '../scripts/shots/types.ts';

// Search Snippets with a few snippets saved, made through the app's own
// Create Snippet form.
const snippets = [
  ['Home address', '3 Harbour View, Westhaven', ';home'],
  ['Thanks', 'Thank you for getting in touch. I’ll reply properly by the end of the week.', ';ty'],
  ['Meeting link', 'https://example.com/meet/garden-group', ';meet'],
];

const shot: Shot = {
  id: 'snippets',
  window: 'launcher',
  steps: async (h) => {
    for (const [name, text, keyword] of snippets) {
      await h.run('create-snippet');
      await h.type(name, /^Name/i);
      await h.type(text, /^Text/i);
      await h.type(keyword, /^Keyword/i);
      await h.press(/^Save Snippet$/);
      await h.wait(1500);
    }
    await h.run('search-snippets');
    await h.waitFor('Home address');
  },
};

export default shot;
