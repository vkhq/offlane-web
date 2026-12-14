import Link from 'next/link';
import type { ReactNode } from 'react';
import { sectionsOf } from '@/lib/docs/blocks/sections';
import { source } from '@/lib/docs/source';
import { ArrowRightIcon } from './icons';

// The blocks the docs' home page is made of: its buttons, and a card for
// each group of pages.

/** A row of buttons. */
export function Buttons({ children }: { children?: ReactNode }) {
  return <div className="my-8 flex flex-wrap gap-3">{children}</div>;
}

/**
 * A button to one of the docs' pages, by its name: <PageButton page="install"
 * primary>Install</PageButton>. A page that isn't there yet, or is a draft
 * where drafts aren't built, has no button rather than a broken one.
 */
export function PageButton({ page, primary = false, children }: { page: string; primary?: boolean; children?: ReactNode }) {
  const found = source.getPage([page]);
  if (!found) return null;
  return (
    <Link href={found.url} className={primary ? 'docs-button docs-button-primary' : 'docs-button'}>
      {children}
    </Link>
  );
}

/** A card for each group of the manual with pages in it, but the first
 *  (Start Here), which the page itself and its buttons are already part of. */
export function GroupCards() {
  const sections = sectionsOf(source.getPageTree()).filter(({ id }) => id !== 'start');
  if (sections.length === 0) return null;
  return (
    <ul className="my-10 grid list-none gap-3 pl-0 sm:grid-cols-2">
      {sections.map((section) => (
        <li key={section.id} className="my-0 pl-0">
          <Link
            href={section.url}
            className="group flex h-full flex-col gap-1.5 rounded-xl border border-hairline bg-card px-5 py-4 transition-colors hover:border-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <span className="flex items-center justify-between gap-3 font-serif text-lg font-semibold text-ink">
              {section.name}
              <ArrowRightIcon className="size-4 shrink-0 text-ink-soft transition-transform group-hover:translate-x-0.5 group-hover:text-brand-strong motion-reduce:transition-none" />
            </span>
            <span className="text-sm leading-6 text-ink-soft">{section.description}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
