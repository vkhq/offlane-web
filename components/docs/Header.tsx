'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import type { Root } from 'fumadocs-core/page-tree';
import { CloseIcon, MenuIcon } from './icons';
import { SearchButton } from './SearchButton';
import { Sidebar } from './Sidebar';
import { ThemeToggle } from './ThemeToggle';

// The bar along the top of every docs page: the menu button (on a narrow
// screen, where the list of pages isn't beside the page), Offlane's logo and
// "Docs", then search and the theme. The menu is a modal dialog, so the page
// behind it can't be reached until it closes, and Esc closes it.

interface HeaderProps {
  readonly tree: Root;
  readonly fresh: readonly string[];
}

export function Header({ tree, fresh }: HeaderProps) {
  const menu = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  // Following a link in the menu leaves it open on the new page otherwise.
  useEffect(() => {
    if (menu.current?.open) menu.current.close();
  }, [pathname]);

  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-canvas">
      <div className="flex h-14 items-center gap-2 px-3 sm:px-5">
        <button
          ref={opener}
          type="button"
          aria-label="Menu"
          aria-haspopup="dialog"
          onClick={() => menu.current?.showModal()}
          className="docs-icon-button lg:hidden"
        >
          <MenuIcon className="size-5" />
        </button>

        <Link
          href="/docs"
          className="flex items-center gap-2.5 rounded-md py-1 pr-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {/* The mark says nothing the name beside it doesn't, so only the
              name has words for a screen reader. Both are small files made
              for this size, so they are used as they are. The name is black
              on clear, and is turned white in the dark. */}
          <Image src="/brand/offlane-mark.png" alt="" width={26} height={26} unoptimized loading="eager" />
          <Image
            src="/brand/offlane-wordmark.png"
            alt="Offlane"
            width={78}
            height={18}
            unoptimized
            loading="eager"
            className="translate-y-px dark:invert"
          />
          <span className="text-[0.9375rem] font-medium text-ink-soft">Docs</span>
        </Link>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <SearchButton />
          <ThemeToggle />
        </div>
      </div>

      <dialog
        ref={menu}
        aria-label="Menu"
        onClose={() => opener.current?.focus()}
        onClick={(event) => {
          // A click on the dimmed page beside the menu closes it.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="docs-menu"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-hairline px-3">
            <span className="px-2 text-sm font-medium text-ink-soft">Offlane Docs</span>
            <button
              type="button"
              aria-label="Close the menu"
              onClick={() => menu.current?.close()}
              className="docs-icon-button"
            >
              <CloseIcon className="size-5" />
            </button>
          </div>
          <div data-sidebar-scroll className="flex-1 overflow-y-auto overscroll-contain px-3 py-5">
            <Sidebar tree={tree} fresh={fresh} />
          </div>
        </div>
      </dialog>
    </header>
  );
}
