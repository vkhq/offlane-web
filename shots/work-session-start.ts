import type { Shot } from './types';

// The Start Work Session form, with a goal typed and the rest as it starts:
// Length 50m, Keep Away Nothing. Nothing is started.
export default {
  id: 'work-session-start',
  window: 'launcher',
  async steps({ run, waitFor, fill, pause }) {
    await run('command:start-work-session');
    await waitFor('Keep Away');
    await fill('[data-field="goal"]', 'Write the report');
    await pause(800);
  },
} satisfies Shot;
