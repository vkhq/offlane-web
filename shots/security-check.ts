import type { Shot } from './types';

// Security Check opened from the launcher: a sentence on the Mac's
// protections, then FileVault, the firewall, Gatekeeper and System
// Integrity Protection under Protections, each on or off. Nothing is
// changed.
export default {
  id: 'security-check',
  window: 'launcher',
  async steps({ openLauncher, type, waitFor, key, pause }) {
    await openLauncher();
    await type('security check');
    await waitFor('FileVault, the firewall, Gatekeeper and SIP');
    await key('Enter');
    await waitFor('Protections');
    await waitFor('Gatekeeper');
    await pause(800);
  },
} satisfies Shot;
