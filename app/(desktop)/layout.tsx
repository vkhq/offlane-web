import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './desktop.css';

// The pages the desktop app opens in a browser. They are kept apart from the
// rest of the site: nothing here counts visits or loads a script from
// another site, and no search engine is to list them.

export const metadata: Metadata = {
  robots: { index: false },
  referrer: 'no-referrer',
};

export const viewport: Viewport = {
  colorScheme: 'light dark',
};

export default function DesktopLayout({ children }: { children: ReactNode }) {
  return (
    <div className="desktop-pages flex flex-1 flex-col bg-canvas text-ink">{children}</div>
  );
}
