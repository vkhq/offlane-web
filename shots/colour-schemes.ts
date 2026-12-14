import type { Shot } from './types';

// Settings › Launcher, scrolled to Colour Schemes so its Appearance choice
// and the schemes' small pictures fill the window.
export default {
  id: 'colour-schemes',
  window: 'main',
  async steps({ page, openSettings, waitFor, pause }) {
    await openSettings('launcher');
    await waitFor('Colour Schemes');
    await page.evaluate(() => {
      const heading = [...document.querySelectorAll('h1, h2, h3, h4')].find(
        (element) => element.textContent?.trim() === 'Colour Schemes',
      );
      heading?.scrollIntoView({ block: 'start' });
    });
    await pause(1500);
  },
} satisfies Shot;
