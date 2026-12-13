import type { Metadata } from 'next';
import Link from 'next/link';
import { source } from '@/lib/docs/source';
import { Suggestions } from '@/lib/docs/suggestions';

// What an address under /docs that is no page shows, with the sidebar beside
// it so the reader can find their way, and the pages whose names are nearest to
// the address asked for. See proxy.ts and not-found/page.tsx.

export const metadata: Metadata = {
  title: 'Page Not Found',
  robots: { index: false },
};

export default function NotFound() {
  const pages = source.getPages().map((page) => ({ url: page.url, title: page.data.title }));
  return (
    <div className="flex justify-center px-5 sm:px-8 lg:px-12 xl:justify-start">
      <article id="content" tabIndex={-1} className="w-full max-w-[36rem] min-w-0 pt-10 pb-16 outline-none sm:pt-14">
        <h1 className="font-serif text-[2rem] leading-tight font-semibold tracking-tight text-ink sm:text-[2.375rem]">
          Page Not Found
        </h1>
        <p className="mt-3 text-lg leading-7 text-ink-soft">There is no page at this address. It may have moved.</p>
        <div className="docs-prose mt-10">
          <Suggestions pages={pages} />
          <p>
            Search the manual with the box at the top, or start from the <Link href="/docs">Introduction</Link>.
          </p>
        </div>
      </article>
    </div>
  );
}
