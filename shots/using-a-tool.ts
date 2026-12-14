import type { Shot } from './types';

// A tool's page as the manual introduces them: three photos added to
// Compress Images, its options under them and its button below.
const files = ['Harbour morning.jpg', 'Hills at dusk.jpg', 'Desk.jpg'];

export default {
  id: 'using-a-tool',
  window: 'main',
  files,
  async steps({ openTool, waitFor, pause }) {
    await openTool('compress-images', files);
    await waitFor('Compress 3 Images');
    await pause(1000);
  },
} satisfies Shot;
