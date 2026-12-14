import type { Shot } from './types';

// The Choose Your Toolkits dialog a first start shows over the window. In
// this version no Mac is offered the Media toolkit's standard build, so the
// dialog lists it as not offered here yet, with Continue, as the Toolkits
// page says.
export default {
  id: 'choose-your-toolkits',
  window: 'main',
  firstStart: true,
  async steps({ waitFor, pause }) {
    await waitFor('Choose Your Toolkits');
    await waitFor('Media');
    await pause(1000);
  },
} satisfies Shot;
