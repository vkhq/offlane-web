'use client';

import { useSearchContext } from 'fumadocs-ui/contexts/search';
import { SearchIcon } from './icons';

// Opens the docs' search. The search itself, and the ⌘K that also opens it,
// come from the provider in app/docs/layout.tsx; this is only its button: a
// field on a wide screen, an icon on a narrow one.

export function SearchButton() {
  const { setOpenSearch } = useSearchContext();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpenSearch(true)}
        className="hidden h-9 w-60 items-center gap-2 rounded-lg border border-line bg-card px-3 text-sm text-ink-soft transition-colors hover:border-ink-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink md:flex"
      >
        <SearchIcon className="size-4 shrink-0" />
        <span className="flex-1 text-left">Search the docs</span>
        <kbd className="font-sans text-xs text-ink-soft" aria-hidden="true">
          ⌘K
        </kbd>
      </button>
      <button
        type="button"
        aria-label="Search the docs"
        onClick={() => setOpenSearch(true)}
        className="docs-icon-button md:hidden"
      >
        <SearchIcon className="size-[18px]" />
      </button>
    </>
  );
}
