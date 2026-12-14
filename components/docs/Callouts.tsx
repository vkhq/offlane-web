import type { ReactNode } from 'react';

// <Note> and <Warning>: a paragraph or two set apart from the text, for
// something worth knowing (a note) or worth knowing before going on (a
// warning). They differ in their word and the weight of their rule, not in
// colour, so they stay quiet beside the page's one red button.

function Callout({ kind, label, children }: { kind: 'note' | 'warning'; label: string; children?: ReactNode }) {
  return (
    <div role="note" className={`docs-callout docs-callout-${kind}`}>
      <p className="docs-callout-label">{label}</p>
      <div className="docs-callout-body">{children}</div>
    </div>
  );
}

export function Note({ children }: { children?: ReactNode }) {
  return (
    <Callout kind="note" label="Note">
      {children}
    </Callout>
  );
}

export function Warning({ children }: { children?: ReactNode }) {
  return (
    <Callout kind="warning" label="Warning">
      {children}
    </Callout>
  );
}
