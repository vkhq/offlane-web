import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { RootProvider } from 'fumadocs-ui/provider/next';
import { Header } from '@/components/docs/Header';
import { SearchDialog } from '@/components/docs/SearchDialog';
import { MacMark } from '@/components/docs/MacMark';
import { Sidebar } from '@/components/docs/Sidebar';
import { appVersion } from '@/lib/docs/features';
import { isNew } from '@/lib/docs/labels';
import { source } from '@/lib/docs/source';
import './docs.css';

// The manual's frame: the bar along the top, the list of every page down
// the left on a wide screen (in the menu on a narrow one), and the page.

export const metadata: Metadata = {
  title: { template: '%s · Offlane Docs', default: 'Offlane Docs' },
  description: 'How to use Offlane: its tools, the launcher and its settings.',
};

export default function Layout({ children }: { children: ReactNode }) {
  const tree = source.getPageTree();
  // The pages labelled New in the sidebar: those about something that came
  // in this version of the app.
  const fresh = source
    .getPages()
    .filter((page) => isNew(page.data.since, appVersion()))
    .map((page) => page.url);

  return (
    // Search is the docs' own box, which fetches the pages' text from
    // /docs/search once and searches it in the browser, rather than ask the
    // server on every key. The theme's own
    // shortcut (the D key) is turned off, as a reader pressing D by chance
    // would see the page change for no reason they could tell.
    <RootProvider
      search={{ SearchDialog }}
      theme={{ hotKey: false }}
    >
      {/* The mark set by MacMark changes this element before it is live,
          so the difference from the server's copy is expected. */}
      <div data-docs suppressHydrationWarning className="flex min-h-dvh flex-col bg-canvas font-sans text-ink">
        <MacMark />
        <a href="#content" className="docs-skip">
          Skip to the page
        </a>
        <Header tree={tree} fresh={fresh} />
        <div className="mx-auto flex w-full max-w-[90rem] flex-1">
          <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-68 shrink-0 border-r border-hairline lg:block">
            <div data-sidebar-scroll className="h-full overflow-y-auto overscroll-contain px-4 pt-8 pb-12">
              <Sidebar tree={tree} fresh={fresh} reveal />
            </div>
          </aside>
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </div>
    </RootProvider>
  );
}
