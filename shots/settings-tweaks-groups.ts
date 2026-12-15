import type { Shot } from './types';

// Settings › Tweaks, cut to one group: the Finder group whole, and the
// Keyboard and Mouse groups with only one tweak's row left showing, so that
// its settings fit in the picture. Every tweak is off, as on a new Mac.
const GROUPS: { id: string; group: string; only?: string }[] = [
  { id: 'settings-tweaks-typed-expansions', group: 'Keyboard', only: 'Typed Expansions' },
  { id: 'settings-tweaks-button-mapper', group: 'Mouse', only: 'Button Mapper' },
  { id: 'settings-tweaks-finder', group: 'Finder' },
];

const shots: Shot[] = GROUPS.map(({ id, group, only }) => ({
  id,
  window: 'main',
  crop: '[data-shot-group]',
  async steps({ page, openSettings, waitFor, pause }) {
    await openSettings('tweaks');
    await waitFor(group);
    await page.evaluate(
      ({ group, only }) => {
        const heading = [...document.querySelectorAll('section > header > h2')].find(
          (each) => each.textContent?.trim() === group,
        );
        const section = heading?.closest('section');
        if (!section) throw new Error(`No ${group} group in Settings › Tweaks.`);
        if (only) {
          // The panel's rows: one for each tweak, its title first.
          const rows = section.querySelector(':scope > div > div');
          for (const row of rows?.children ?? []) {
            if (row.querySelector('p')?.textContent?.trim() !== only) {
              (row as HTMLElement).style.display = 'none';
            }
          }
        }
        section.setAttribute('data-shot-group', '');
        section.scrollIntoView({ block: 'center' });
      },
      { group, only },
    );
    await pause(800);
  },
}));

export default shots;
