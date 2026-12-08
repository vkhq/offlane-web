'use client';

import { useEffect } from 'react';
import { knownProject, PRODUCTION_PROJECT } from '../../config';
import { isFramed, Shell, styles } from '../../shell';
import { handleXCallback } from '../../x';

// The page X sends its window back to. It hands X's answer to the page that
// opened the window, on this site only, and closes. The code is taken out of
// the address at once, and is never shown or kept. It loads nothing of
// Firebase, so that it is quick: X's code is only good for 30 seconds.

const project = knownProject(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
const staging = project !== null && project !== PRODUCTION_PROJECT;

export function XCallback() {
  useEffect(() => {
    // Shown inside another page, it hands nothing to anyone.
    if (!isFramed()) handleXCallback(window);
  }, []);

  // Seen only when nothing opened the window, or it could not close itself.
  return (
    <Shell staging={staging}>
      <p className={styles.soft}>You can close this window.</p>
    </Shell>
  );
}
