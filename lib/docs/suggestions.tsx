'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { nearestPages, type Candidate } from './nearest';

// The pages the not-found page suggests, nearest by name to the address the
// reader asked for. The not-found page is made once, as the site is built,
// and shown for every unknown address; so the address is read here, in the
// browser, where it is known.

const noChange = () => () => {};
const pathname = () => window.location.pathname;
const notYet = () => null;

export function Suggestions({ pages }: { pages: readonly Candidate[] }) {
  const path = useSyncExternalStore(noChange, pathname, notYet);
  const nearest = path === null ? [] : nearestPages(path, pages);
  if (nearest.length === 0) return null;
  return (
    <>
      <p>Perhaps you were looking for one of these:</p>
      <ul>
        {nearest.map((page) => (
          <li key={page.url}>
            <Link href={page.url}>{page.title}</Link>
          </li>
        ))}
      </ul>
    </>
  );
}
