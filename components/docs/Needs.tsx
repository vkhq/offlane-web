import { Fragment } from 'react';
import { needsParts, type NeedsProps } from '@/lib/docs/blocks/needs';

// <Needs macos="26" toolkit="media" permission="accessibility" />: what a
// feature needs before it works, on one quiet line.

export function Needs(props: NeedsProps) {
  const parts = needsParts(props);
  if (parts.length === 0) return null;
  return (
    <p className="my-5 text-sm leading-6 text-ink-soft">
      <span className="font-medium text-ink">Needs</span>{' '}
      {parts.map((part, at) => (
        <Fragment key={part}>
          {at > 0 && (
            <>
              <span aria-hidden="true" className="px-1.5">
                ·
              </span>
              <span className="sr-only">, </span>
            </>
          )}
          {part}
        </Fragment>
      ))}
    </p>
  );
}
