import type { Shot } from './types';

// The Recordings page with Documents chosen as its folder, and the voice
// memo the runner makes there opened in its editor: the recorder at the
// top, and the memo's waveform with Mark Start, Mark End, Trim, Cut Out,
// Split at Playhead, Rename and Transcribe under it. The waveform is drawn
// with the Media toolkit.
export default {
  id: 'recordings',
  window: 'main',
  files: ['Quay tune.mp3'],
  needs: ['media'],
  async steps({ page, openHome, press, waitFor, answerOpenDialog, sample, pause }) {
    await openHome();
    await press('Recordings');
    await pause(1500);
    // The folder is chosen once; a second try finds it chosen already.
    if ((await page.getByRole('button', { name: 'Choose Folder…' }).count()) > 0) {
      await press('Choose Folder…');
      await answerOpenDialog(sample('Quay tune.mp3').replace(/\/[^/]+$/, ''));
    }
    await waitFor('Voice memo');
    await press('Voice memo');
    await waitFor('Split at Playhead');
    await pause(1500);
  },
} satisfies Shot;
