import type { Shot } from './types';

// The launcher with “f invoice” typed: the PDFs and the folder whose names
// hold “invoice”, each with the folder it is in. The runner puts them in
// Documents. The first search asks where to look; the home folder is enough.
export default {
  id: 'file-search',
  window: 'launcher',
  async steps({ page, openLauncher, type, press, waitFor, waitForGone, pause }) {
    await openLauncher();
    await type('f invoice');
    await pause(1500);
    if (await page.evaluate(() => document.body.innerText.includes('Home Folder Only'))) {
      await press('Home Folder Only', { exact: true });
      await pause(5000);
      await type('f invoic');
      await type('f invoice');
    }
    await waitFor('Invoice 0142', { timeout: 90_000 });
    // The list is whole once the files have all been listed.
    await waitForGone('Listing your files', { timeout: 240_000 });
    await pause(1500);
  },
} satisfies Shot;
