import type { Shot } from './types';

// Cut by Words and Cut Silences with the talk the runner makes from the
// spoken clip (see scripts/shots/toolkit.mjs). Cut by Words is taken before
// it has heard the words, as the macOS of GitHub's Macs has no speech engine
// ready to hear them; Cut Silences shows its waveform with the pauses it
// would cut.
const files = ['Harbour talk.mp4'];

const shots: Shot[] = [
  {
    id: 'tool:cut-by-words',
    window: 'main',
    files,
    needs: ['media'],
    async steps({ openTool, waitFor, pause }) {
      await openTool('cut-by-words', files);
      await waitFor('Harbour talk');
      await waitFor('Hear the Words');
      await pause(1500);
    },
  },
  {
    id: 'tool:cut-silences',
    window: 'main',
    files,
    needs: ['media'],
    async steps({ page, openTool, waitFor, pause }) {
      await openTool('cut-silences', files);
      await waitFor('Removes');
      // The waveform is under the video: the card that holds it is brought
      // into view, with the video's foot above it.
      await page.evaluate(() => {
        const removes = [...document.querySelectorAll('main *')].find(
          (element) => element.children.length === 0 && element.textContent?.trim().startsWith('Removes'),
        );
        removes?.scrollIntoView({ block: 'start' });
        document.querySelector('main')?.scrollBy?.(0, -120);
      });
      await pause(1500);
    },
  },
];

export default shots;
