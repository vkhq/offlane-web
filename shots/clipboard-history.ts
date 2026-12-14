import type { Shot } from './types';

// Clipboard History with recent copies of text, a link, a colour and a
// picture. It is off until turned on in Settings, so it is
// turned on first; the copies are then made as copying in an app would, and
// the app records them itself.
export default {
  id: 'clipboard-history',
  window: 'launcher',
  files: ['Harbour morning.jpg'],
  async steps({ main, openSettings, copy, copyPicture, openLauncher, type, waitFor, pause }) {
    await openSettings('launcher');
    const toggle = '[role="switch"][aria-label="Keep clipboard history"]';
    await main.waitForSelector(toggle, { state: 'attached', timeout: 30_000 });
    const on = await main.evaluate(
      (selector) => document.querySelector(selector)?.getAttribute('aria-checked') === 'true',
      toggle,
    );
    // The switch has a label for screen readers but no words of its own to
    // press by, so it is pressed directly.
    if (!on) {
      await main.evaluate((selector) => {
        const element = document.querySelector<HTMLElement>(selector);
        element?.scrollIntoView({ block: 'center' });
        element?.click();
      }, toggle);
      await main.waitForSelector(`${toggle}[aria-checked="true"]`, { timeout: 10_000 });
    }
    await pause(1500);
    await copy('Flat 4B, 27 Quay Street, Porthaven');
    await copy('https://example.com/tide-times');
    await copy('#3F8FB5');
    await copyPicture('Harbour morning.jpg');
    await copy('Can we move the call to Thursday afternoon?');
    await openLauncher();
    // “c” and a space search the clipboard's history.
    await type('c ');
    await waitFor('Can we move the call');
    await pause(800);
  },
} satisfies Shot;
