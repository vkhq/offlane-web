import type { ReactNode } from 'react';

/** A small word beside a page's title, in the sidebar or at the top of the
 *  page, such as Draft or New. */
export function Label({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block shrink-0 rounded-[0.3rem] border border-fd-border px-1.5 py-px align-middle font-sans text-[0.6875rem] leading-4 font-medium tracking-normal text-fd-muted-foreground">
      {children}
    </span>
  );
}
