import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { RootProvider } from 'fumadocs-ui/provider/next';
import { source } from '@/lib/docs/source';
import './docs.css';

// The manual: a sidebar of every page, grouped, beside the page itself.

export const metadata: Metadata = {
  title: { template: '%s · Offlane Docs', default: 'Offlane Docs' },
  description: 'How to use Offlane: its tools, the launcher and its settings.',
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    // Search reads one index built with the site, from /docs/search: the
    // static type is what makes it fetch that once and search in the
    // browser, rather than ask the server on every key.
    <RootProvider search={{ options: { type: 'static', api: '/docs/search' } }}>
      <DocsLayout
        tree={source.getPageTree()}
        nav={{ title: 'Offlane Docs', url: '/docs' }}
        githubUrl="https://github.com/vkhq/offlane-app"
      >
        {children}
      </DocsLayout>
    </RootProvider>
  );
}
