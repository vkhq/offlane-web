import type { Shot } from './types';

// Settings › Connected Apps, before any AI app is added: what it says an app
// may do, Add an AI App…, and Recent Activity.
export default {
  id: 'settings-connected-apps',
  window: 'main',
  async steps({ openSettings, waitFor, pause }) {
    await openSettings('connected-apps');
    await waitFor('Recent Activity');
    await pause(1500);
  },
} satisfies Shot;
