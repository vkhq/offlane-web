import type { Shot } from './types';

// Settings, open over the window on one of its groups: Shortcuts for the
// picture of Settings as a whole, and a picture of each group a page shows.
// Toolkits and Updates list the Media toolkit as installed, so they are
// taken once the toolkit is there.
const GROUPS: { id: string; group: string; needs?: string[] }[] = [
  { id: 'settings', group: 'shortcuts' },
  { id: 'settings-toolkits', group: 'toolkits', needs: ['media'] },
  { id: 'settings-background', group: 'background' },
  { id: 'settings-storage', group: 'storage' },
  { id: 'settings-launcher', group: 'launcher' },
  { id: 'settings-tweaks', group: 'tweaks' },
  { id: 'settings-keys-and-names', group: 'keys-and-names' },
  { id: 'settings-support', group: 'support' },
  { id: 'settings-updates', group: 'updates', needs: ['media'] },
];

/**
 * Support is cut to its Diagnostics section: the note under Your Email,
 * further down, is squeezed into a column a word wide on the Macs the
 * pictures are taken on.
 */
const CROP: Record<string, string> = {
  'settings-support': 'section:has(> header > h2):not(form > section)',
};

const shots: Shot[] = GROUPS.map(({ id, group, needs }) => ({
  id,
  window: 'main',
  needs,
  crop: CROP[id],
  async steps({ page, openSettings, leaveOutHidden, pause }) {
    await openSettings(group);
    await pause(1500);
    // Updates' footnote names, in passing, a program the docs leave out.
    if (group === 'updates') await leaveOutHidden();
    // Where the Media toolkit had to be laid out by hand, from Homebrew's
    // FFmpeg, it may not be the build the app's catalogue offers: Settings
    // then offers an update a person who installed it wouldn't see, and its
    // version and size aren't theirs. Such a picture isn't kept.
    if (needs?.includes('media')) {
      const offered = await page.evaluate(
        () =>
          document.body.innerText.includes('Update available') ||
          [...document.querySelectorAll('button')].some(
            (button) => /^Update\b/.test(button.innerText.trim()) && button.getBoundingClientRect().width > 0,
          ),
      );
      if (offered) {
        throw new Error(
          'Settings offers the Media toolkit an update: the build installed here isn’t the one the app offers, so its version and size aren’t what a person sees.',
        );
      }
    }
  },
}));

export default shots;
