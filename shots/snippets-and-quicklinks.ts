import type { Shot, ShotHelpers } from './types';

// Snippets and a quicklink, put in through the launcher's own forms as a
// person would: the forms filled in, and the lists they then appear in.

const SNIPPETS = [
  { name: 'Home address', text: 'Flat 4B, 27 Quay Street, Porthaven PH2 7QS', keyword: 'addr' },
  { name: 'Thanks for your email', text: 'Thanks for your email. I’ll read it properly and reply by the end of the week.', keyword: 'ty' },
  { name: 'Meeting link', text: 'https://example.com/meet/harbour-board', keyword: 'meet' },
  { name: 'Out of office', text: 'I’m away until Monday 6 April, with no email. For anything urgent, please call the harbour office.', keyword: 'ooo' },
];

/** Opens one of the launcher's commands by typing its name. */
async function openCommand({ openLauncher, type, waitFor, key, pause }: ShotHelpers, title: string) {
  // A form just saved stays open, empty, for another; Escape leaves it and
  // then closes the launcher, so that it opens afresh on its search.
  await key('Escape');
  await key('Escape');
  await pause(600);
  await openLauncher();
  await type(title);
  await waitFor(title);
  await key('Enter');
  await pause(1200);
}

/** Fills in the Create Snippet form, leaving it open. */
async function fillSnippet(helpers: ShotHelpers, snippet: (typeof SNIPPETS)[number]) {
  await openCommand(helpers, 'Create Snippet');
  await helpers.waitFor('Save Snippet');
  await helpers.fill('[data-field="name"]', snippet.name);
  await helpers.fill('[data-field="text"]', snippet.text);
  await helpers.fill('[data-field="keyword"]', snippet.keyword);
}

/** Saves every snippet above. */
async function saveSnippets(helpers: ShotHelpers) {
  for (const snippet of SNIPPETS) {
    await fillSnippet(helpers, snippet);
    // The button's words come with its keys, so it is pressed by its
    // first words; the form then empties itself for another.
    await helpers.press('Save Snippet');
    await helpers.page.waitForFunction(
      () => (document.querySelector<HTMLInputElement>('[data-field="name"]')?.value ?? '') === '',
      undefined,
      { timeout: 10_000 },
    );
    await helpers.pause(800);
  }
}

/** Fills in the Create Quicklink form for the tide times, leaving it open. */
async function fillQuicklink(helpers: ShotHelpers) {
  await openCommand(helpers, 'Create Quicklink');
  await helpers.waitFor('Save Quicklink');
  await helpers.fill('[data-field="template"]', 'https://example.com/tides?place={query}');
  await helpers.fill('[data-field="alias"]', 'tide');
}

const shots: Shot[] = [
  {
    // The Create Snippet form, filled in and not yet saved.
    id: 'create-snippet',
    window: 'launcher',
    async steps(helpers) {
      await fillSnippet(helpers, SNIPPETS[0]);
      await helpers.pause(800);
    },
  },
  {
    // Search Snippets, with the snippets saved here listed and the first
    // one's text and details beside the list.
    id: 'snippets',
    window: 'launcher',
    async steps(helpers) {
      await saveSnippets(helpers);
      await openCommand(helpers, 'Search Snippets');
      await helpers.waitFor('Home address');
      await helpers.pause(1000);
    },
  },
  {
    // The Create Quicklink form, with a link that takes a word and an alias.
    id: 'create-quicklink',
    window: 'launcher',
    async steps(helpers) {
      await fillQuicklink(helpers);
      await helpers.pause(800);
    },
  },
  {
    // A quicklink saved here, found by its alias with a word typed after it.
    id: 'quicklinks',
    window: 'launcher',
    async steps(helpers) {
      await fillQuicklink(helpers);
      // The button's words come with its keys, ⌘↵, which save it too.
      await helpers.key('Meta+Enter');
      await helpers.pause(1500);
      await helpers.openLauncher();
      await helpers.type('tide porthaven');
      await helpers.waitFor('porthaven');
      await helpers.pause(1000);
    },
  },
];

export default shots;
