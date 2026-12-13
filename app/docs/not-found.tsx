import type { Metadata } from 'next';
import Link from 'next/link';
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from 'fumadocs-ui/layouts/docs/page';

// What an address under /docs that is no page shows, with the sidebar beside
// it so the reader can find their way. See proxy.ts and not-found/page.tsx.

export const metadata: Metadata = {
  title: 'Page Not Found',
  robots: { index: false },
};

export default function NotFound() {
  return (
    <DocsPage>
      <DocsTitle>Page Not Found</DocsTitle>
      <DocsDescription>There is no page at this address. It may have moved.</DocsDescription>
      <DocsBody>
        <p>
          Search the manual with the box at the top, or start from the{' '}
          <Link href="/docs">Introduction</Link>.
        </p>
      </DocsBody>
    </DocsPage>
  );
}
