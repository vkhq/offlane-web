import Image from 'next/image';
import { deepLinkFor, requireOpenable } from '@/lib/docs/blocks/features';

// <OpenInOffline id="tool:compress-video" />: a link that opens the tool or
// command in Offlane, where Offlane can be: on a Mac. It is in the page for
// everyone, but hidden until MacMark has marked the docs as read on a Mac,
// which happens before the page is drawn, so it never pushes the page down
// once it is showing. An id that isn't a tool or command of the app stops
// the build.

export function OpenInOffline({ id }: { id: string }) {
  const feature = requireOpenable(id);
  return (
    <p className="my-6 hidden [[data-mac]_&]:block">
      <a href={deepLinkFor(id)} className="docs-button">
        <Image src="/brand/offlane-mark.png" alt="" width={18} height={18} unoptimized />
        Open {feature.name} in Offlane
      </a>
    </p>
  );
}
