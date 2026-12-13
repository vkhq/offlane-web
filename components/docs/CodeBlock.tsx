'use client';

import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { CheckIcon, CopyIcon } from './icons';

// A block of code, such as a Terminal command, with a button that copies it.
// The code arrives already coloured, from the highlighter the pages are
// compiled with; its background is the docs' own, from docs.css.

export function CodeBlock({ children, className, ...props }: ComponentProps<'pre'>) {
  const pre = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    const text = pre.current?.querySelector('code')?.innerText ?? pre.current?.innerText ?? '';
    try {
      await navigator.clipboard.writeText(text.replace(/\n$/, ''));
      setCopied(true);
    } catch {
      // The browser refused, as it may without a click it trusts; the code
      // can still be selected and copied by hand.
    }
  };

  return (
    <div className="docs-code group/code">
      <pre ref={pre} {...props} className={`${className ?? ''} docs-code-pre`}>
        {children}
      </pre>
      <button type="button" onClick={copy} className="docs-copy">
        {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
        <span>{copied ? 'Copied' : 'Copy'}</span>
      </button>
      <span role="status" className="sr-only">
        {copied ? 'Copied' : ''}
      </span>
    </div>
  );
}
