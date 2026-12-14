import type { ReactNode } from 'react';

// <Steps> and <Step>: things to do in order, numbered, with a thin line down
// the side joining them. A step can have a short title of its own:
// <Step title="Choose the files">…</Step>.

export function Steps({ children }: { children?: ReactNode }) {
  return <ol className="docs-steps">{children}</ol>;
}

export function Step({ title, children }: { title?: string; children?: ReactNode }) {
  return (
    <li className="docs-step">
      {title && <p className="docs-step-title">{title}</p>}
      {children}
    </li>
  );
}
