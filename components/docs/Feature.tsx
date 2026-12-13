import type { ReactNode } from 'react';
import { featureAnchor, requireFeature } from '@/lib/docs/blocks/features';

// <Feature id="command:paste-plain-text">…</Feature>: marks the part of a
// page about one feature, giving it an id made from the feature's (see
// featureAnchor), so that /docs/go/<feature id> can lead straight to it. It
// draws nothing of its own. An id the app doesn't have stops the build.

export function Feature({ id, children }: { id: string; children?: ReactNode }) {
  requireFeature(id, 'Feature');
  return (
    <div id={featureAnchor(id)} data-feature={id} className="scroll-mt-20">
      {children}
    </div>
  );
}
