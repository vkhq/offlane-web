import type { Shot, ShotHelpers } from './types';

// The tools a link can't open with files: Create Archive and Extract Archive
// take none by link, and Record Screen isn't opened by one at all. Each is
// opened from its tile on Home, as a person would, and the archive tools are
// given their files by dropping them on the page, as from Finder.

type Archive = { tool: string; name: string; files: readonly string[]; ready: string };

const ARCHIVES: Archive[] = [
  // A folder and two PDFs, to be made into one ZIP.
  { tool: 'create-archive', name: 'Create Archive', files: ['Invoices', 'Lease 2026.pdf', 'Quarterly report.pdf'], ready: 'Invoices' },
  // A ZIP of photos, to be opened into a folder.
  { tool: 'extract-archive', name: 'Extract Archive', files: ['Holiday photos.zip'], ready: 'Holiday photos' },
];

async function withFiles(helpers: ShotHelpers, archive: Archive) {
  await helpers.openFromHome(archive.tool);
  await helpers.waitFor(archive.name);
  await helpers.drop(archive.files);
  await helpers.waitFor(archive.ready);
  await helpers.pause(1500);
}

const shots: Shot[] = [
  ...ARCHIVES.flatMap((archive): Shot[] => [
    {
      id: `tool:${archive.tool}`,
      window: 'main',
      files: archive.files,
      steps: (helpers) => withFiles(helpers, archive),
    },
    {
      id: `tool:${archive.tool}-result`,
      window: 'main',
      files: archive.files,
      async steps(helpers) {
        await withFiles(helpers, archive);
        await helpers.runTool();
        await helpers.pause(1000);
      },
    },
  ]),
  {
    // Record Screen's page before anything is recorded: Ready to record, the
    // switches for sound, microphone, camera and shortcuts, and the three
    // ways to record.
    id: 'tool:record-screen',
    window: 'main',
    async steps({ openFromHome, waitFor, pause }) {
      await openFromHome('record-screen');
      await waitFor('Ready to record');
      await pause(1500);
    },
  },
];

export default shots;
