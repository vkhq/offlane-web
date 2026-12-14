import type { Shot } from './types';

// A colour scheme of one's own being changed: Offlane's scheme copied with
// Duplicate and Edit, which opens the editor in Settings › Launcher with its
// name, Dark and Light, the list of colours and the launcher's picture.
export default {
  id: 'colour-schemes-editor',
  window: 'main',
  async steps({ page, openSettings, waitFor, press, pause }) {
    await openSettings('launcher');
    await waitFor('Colour Schemes');
    // Offlane's own scheme is the one chosen on a fresh start.
    await press('Duplicate and Edit', { exact: true });
    await waitFor('Panel Tint');
    // The editor starts at its name, with Dark and Light under it; it is
    // brought to the top so the colours and the picture fill the window.
    await page.evaluate(() => {
      const modes = document.querySelector('[role="radiogroup"][aria-label="Set to Edit"]');
      let editor = modes?.parentElement ?? null;
      while (editor && !editor.querySelector('input[type="color"]')) editor = editor.parentElement;
      editor?.scrollIntoView({ block: 'start' });
    });
    await pause(1200);
  },
} satisfies Shot;
