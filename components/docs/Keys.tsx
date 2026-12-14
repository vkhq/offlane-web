import { Children, isValidElement, type ReactNode } from 'react';
import { splitKeys, spokenKeys } from '@/lib/docs/blocks/keys';

// <Keys>⌘⇧P</Keys>: keys pressed together, each drawn as a keycap. A screen
// reader hears the keys' names ("Command Shift P") rather than the symbols,
// which most read badly or not at all.

/** The text inside the element, however MDX has wrapped it. */
function textOf(node: ReactNode): string {
  return Children.toArray(node)
    .map((child) => {
      if (typeof child === 'string' || typeof child === 'number') return String(child);
      if (isValidElement<{ children?: ReactNode }>(child)) return textOf(child.props.children);
      return '';
    })
    .join('');
}

export function Keys({ children }: { children?: ReactNode }) {
  const keys = splitKeys(textOf(children));
  return (
    <kbd className="docs-keys">
      <span className="sr-only">{spokenKeys(keys)}</span>
      <span aria-hidden="true" className="inline-flex gap-[3px] align-[0.05em]">
        {keys.map((key, at) => (
          <span key={at} className="docs-keycap">
            {key.label}
          </span>
        ))}
      </span>
    </kbd>
  );
}
