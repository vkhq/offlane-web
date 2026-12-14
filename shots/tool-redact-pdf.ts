import type { Shot, ShotHelpers } from './types';

// Redact PDF with the lease open: both names and the phone number on its
// first page found and marked, with the Marked list beside the page.
async function markThree({ page, openTool, waitFor, fill, press, pause }: ShotHelpers) {
  await openTool('redact-pdf', ['Lease 2026.pdf']);
  // Where the window is too narrow for them to stand beside the page, the
  // tool's settings are a drawer, closed until it is opened.
  await page.evaluate(() => document.querySelector<HTMLElement>('button[aria-label="Show Settings"]')?.click());
  await waitFor('Find and Mark');
  for (const words of ['Morwenna Tregarthen', 'Idris Penhallow', '01632 960 271']) {
    await fill('input[aria-label="Words to Find"]', words);
    await press('Mark All', { exact: true });
    await pause(2500);
  }
  // Out of the field, whose ring would draw the eye from the page.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

const shots: Shot[] = [
  {
    id: 'tool:redact-pdf',
    window: 'main',
    wide: true,
    files: ['Lease 2026.pdf'],
    async steps(helpers) {
      await markThree(helpers);
      await helpers.pause(1000);
    },
  },
  {
    id: 'tool:redact-pdf-result',
    window: 'main',
    wide: true,
    files: ['Lease 2026.pdf'],
    async steps(helpers) {
      await markThree(helpers);
      await helpers.runTool();
    },
  },
];

export default shots;
