import type { ReactNode } from 'react';

/** A small word beside a page's title, in the sidebar or at the top of the
 *  page, such as Draft or New. */
export function Label({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-fd-border px-2 py-0.5 align-middle text-xs font-medium text-fd-muted-foreground">
      {children}
    </span>
  );
}
