import type { Shot } from './types';

// The captures, for the Captures page: the launcher with “capture” typed,
// listing Capture Area, Capture Window, Capture Screen, Capture Last Area
// Again and Capture Scrolling Area; and the Captures section of Settings ›
// Launcher, with Wait Before Capturing and Window Shadow.
const shots: Shot[] = [
  {
    id: 'launcher-captures',
    window: 'launcher',
    async steps({ openLauncher, type, waitFor, pause }) {
      await openLauncher();
      await type('capture');
      await waitFor('Capture Scrolling Area');
      await pause(800);
    },
  },
  {
    id: 'settings-captures',
    window: 'main',
    crop: 'section:has(> header > h2:text-is("Captures"))',
    async steps({ page, openSettings, waitFor, pause }) {
      await openSettings('launcher');
      await waitFor('Wait Before Capturing');
      await page.locator('section:has(> header > h2:text-is("Captures"))').first().scrollIntoViewIfNeeded();
      await pause(1000);
    },
  },
];

export default shots;
