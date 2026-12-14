import type { Shot } from './types';

// Settings › Privacy with sharing turned on and a few events under Recent
// Events. The runner blocks the address usage data goes to and lists the
// events before the app starts (see scripts/shots/usage.mjs), so nothing is
// sent from the Mac that takes it.
export default {
  id: 'settings-privacy',
  window: 'main',
  // The switch's own row is named as the first start's question is.
  allow: ['Share Anonymous Usage Data'],
  async steps({ openSettings, waitFor, pause }) {
    await openSettings('privacy');
    await waitFor('Recent Events');
    await waitFor('tool_run');
    await pause(1200);
  },
} satisfies Shot;
