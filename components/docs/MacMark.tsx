'use client';

import { useEffect } from 'react';
import { InlineScript } from './InlineScript';

// Marks the docs with `data-mac` when they are read on a Mac, so that what
// only makes sense there (an "Open in Offlane" link) can be shown by CSS
// alone. The mark is made by a script inside the docs' outer element, which
// runs before the page below it is drawn, so nothing moves when it appears.
// An iPad says it is a Mac too, but has a touch screen; it isn't marked.

const TEST =
  "var n=navigator,p=(n.userAgentData&&n.userAgentData.platform)||n.platform||'';" +
  'var mac=/mac/i.test(p)&&!(n.maxTouchPoints>1);';

/** Run where the docs' outer element is the script's parent. */
const MARK =
  `(function(){try{${TEST}` +
  "var e=document.currentScript&&document.currentScript.closest('[data-docs]');" +
  "if(mac&&e)e.setAttribute('data-mac','')}catch(_){}})()";

/** Whether this browser is on a Mac, read the same way as the script does. */
function onMac(): boolean {
  const n = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = n.userAgentData?.platform || n.platform || '';
  return /mac/i.test(platform) && !(n.maxTouchPoints > 1);
}

export function MacMark() {
  // After a client-side navigation into the docs the script above doesn't
  // run, so the mark is made here instead.
  useEffect(() => {
    if (onMac()) document.querySelector('[data-docs]')?.setAttribute('data-mac', '');
  }, []);
  return <InlineScript html={MARK} />;
}
