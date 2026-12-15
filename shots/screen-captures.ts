import type { Shot } from './types';

// The Captures section of Settings › Launcher, for the Captures page, with
// Wait Before Capturing and Window Shadow.
const shots: Shot[] = [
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
