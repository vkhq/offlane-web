import Link from 'next/link';
import type { Item } from 'fumadocs-core/page-tree';
import { ArrowLeftIcon, ArrowRightIcon } from './icons';

// The foot of every page: the pages before and after it in the sidebar's
// order, the version of Offlane it was last followed on, where to say that
// something on it is wrong, and the site's own links. Privacy and Terms are
// plain links, not client-side ones, as the rest of the site isn't drawn by
// the docs' layout and shouldn't keep its theme.

const EMAIL = 'offlaneapp@gmail.com';
const REPOSITORY = 'https://github.com/vkhq/offlane-app';

interface PageFootProps {
  readonly title: string;
  readonly url: string;
  readonly checked?: string;
  readonly previous?: Item;
  readonly next?: Item;
}

/** The link that opens a new email about the page. */
export function mailtoFor(title: string): string {
  const subject = `Offlane Docs: ${title}`;
  return `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;
}

/** The link that opens a new issue about the page on GitHub. */
export function issueFor(title: string, url: string): string {
  const params = new URLSearchParams({
    title: `Docs: ${title}`,
    body: `Page: https://www.offlane.app${url}\n\nWhat is wrong:\n`,
  });
  return `${REPOSITORY}/issues/new?${params}`;
}

function Neighbour({ item, direction }: { item: Item; direction: 'previous' | 'next' }) {
  const next = direction === 'next';
  return (
    <Link
      href={item.url}
      rel={direction === 'next' ? 'next' : 'prev'}
      className={`group flex flex-col gap-1 rounded-xl border border-hairline px-4 py-3 transition-colors hover:border-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${next ? 'items-end text-right sm:col-start-2' : 'items-start'}`}
    >
      <span className="flex items-center gap-1.5 text-xs text-ink-soft">
        {!next && <ArrowLeftIcon className="size-3.5" />}
        {next ? 'Next' : 'Previous'}
        {next && <ArrowRightIcon className="size-3.5" />}
      </span>
      <span className="font-medium text-ink group-hover:text-brand-strong">{item.name}</span>
    </Link>
  );
}

export function PageFoot({ title, url, checked, previous, next }: PageFootProps) {
  const link = 'underline decoration-line underline-offset-[3px] hover:text-brand-strong hover:decoration-current';

  return (
    <footer className="mt-16 flex flex-col gap-10">
      {(previous || next) && (
        <nav aria-label="Previous and next pages" className="grid gap-3 sm:grid-cols-2">
          {previous && <Neighbour item={previous} direction="previous" />}
          {next && <Neighbour item={next} direction="next" />}
        </nav>
      )}

      <div className="flex flex-col gap-2 border-t border-hairline pt-6 text-sm text-ink-soft">
        {checked && <p>Last checked with Offlane {checked}.</p>}
        <p>
          Something wrong on this page?{' '}
          <a className={link} href={mailtoFor(title)}>
            Email us
          </a>{' '}
          or{' '}
          <a className={link} href={issueFor(title, url)}>
            open an issue on GitHub
          </a>
          .
        </p>
      </div>

      <ul className="flex flex-wrap gap-x-6 gap-y-2 pb-4 text-sm text-ink-soft">
        <li>
          <a className={link} href="/privacy">
            Privacy
          </a>
        </li>
        <li>
          <a className={link} href="/terms">
            Terms
          </a>
        </li>
        <li>
          <a className={link} href={REPOSITORY}>
            GitHub
          </a>
        </li>
      </ul>
    </footer>
  );
}
