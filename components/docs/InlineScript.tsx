'use client';

// A script that runs as the page's HTML is read, before anything is drawn,
// so that what it changes never shows changing. React would warn about a
// script it renders, and it never runs one it adds to the page later, so the
// server writes it as a script and the browser keeps it as plain text; a
// component that needs the same effect after a client-side navigation does
// it again in an effect of its own.

export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
