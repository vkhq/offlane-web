import Link from 'next/link';
import type { ComponentProps } from 'react';

// How the plain parts of a page are drawn: its headings, links and tables.
// Most of their look is in docs.css, under .docs-prose; these add what CSS
// can't, such as a link to each section.

type HeadingProps = ComponentProps<'h2'>;

/** A section's heading, with a link to the section beside it that shows
 *  on hover or focus, for sharing the address. */
function heading(Tag: 'h2' | 'h3' | 'h4') {
  return function Heading({ id, children, ...props }: HeadingProps) {
    if (!id) return <Tag {...props}>{children}</Tag>;
    return (
      <Tag id={id} {...props} className="group/heading">
        {children}
        <a href={`#${id}`} className="docs-anchor" aria-label="Link to this section">
          #
        </a>
      </Tag>
    );
  };
}

export const H2 = heading('h2');
export const H3 = heading('h3');
export const H4 = heading('h4');

/** A link: another docs page is reached without loading the site again;
 *  anything else is a plain link. */
export function Anchor({ href = '', ...props }: ComponentProps<'a'>) {
  if (href.startsWith('/docs')) return <Link href={href} {...props} />;
  return <a href={href} {...props} />;
}

/** A table, which scrolls on its own, inside the column, when it is too
 *  wide for a narrow screen; the page itself never scrolls sideways. */
export function Table(props: ComponentProps<'table'>) {
  return (
    <div className="docs-table" role="region" aria-label="Table" tabIndex={0}>
      <table {...props} />
    </div>
  );
}
