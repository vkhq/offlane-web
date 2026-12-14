import type { Shot, ShotHelpers } from './types';

// Burn In Subtitles with the harbour video added and its subtitle file
// chosen in the options bar, as Choose File… would, so the preview shows a
// line of them; and once it has run. A link would add the subtitle file as a
// second video, so only the video comes by link.
const files = ['Harbour walk.mp4', 'Harbour walk.srt'];

async function ready({ openTool, waitFor, choose, pause }: ShotHelpers) {
  await openTool('burn-in-subtitles', ['Harbour walk.mp4']);
  await waitFor('Harbour walk');
  await choose('input[type="file"][accept=".srt,.vtt,.ass"]', ['Harbour walk.srt']);
  await waitFor('Harbour walk.srt');
  await pause(3000);
}

const shots: Shot[] = [
  { id: 'tool:burn-in-subtitles', window: 'main', files, needs: ['media'], steps: ready },
  {
    id: 'tool:burn-in-subtitles-result',
    window: 'main',
    files,
    needs: ['media'],
    async steps(helpers) {
      await ready(helpers);
      await helpers.runTool({ timeout: 180_000 });
      await helpers.pause(1000);
    },
  },
];

export default shots;
