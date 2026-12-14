import type { Shot } from '../scripts/shots/types.ts';

// Settings › Toolkits before the Media toolkit is installed, so its row
// shows the Install button. It is taken first, as the Media toolkit is
// installed for the video and audio tools' shots.
const shot: Shot = {
  id: 'settings-toolkits',
  window: 'main',
  order: -1,
  steps: (h) => h.openSettings('toolkits'),
};

export default shot;
