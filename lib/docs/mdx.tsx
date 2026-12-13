import type { MDXComponents } from 'mdx/types';
import type { ComponentProps } from 'react';
import { Note, Warning } from '@/components/docs/Callouts';
import { CodeBlock } from '@/components/docs/CodeBlock';
import { Feature } from '@/components/docs/Feature';
import { Buttons, GroupCards, PageButton } from '@/components/docs/Home';
import { Keys } from '@/components/docs/Keys';
import { Needs } from '@/components/docs/Needs';
import { OpenInOffline } from '@/components/docs/OpenInOffline';
import { Option, Options } from '@/components/docs/Options';
import { Anchor, H2, H3, H4, Table } from '@/components/docs/prose';
import { Shot } from '@/components/docs/Shot';
import { Step, Steps } from '@/components/docs/Steps';

// The components a page in content/docs can use without importing them:
// the docs' own blocks, and the docs' versions of plain Markdown's headings,
// links, tables and code. Only these are given, so that every page is drawn
// in the docs' own look; see components/docs for each.

/** A picture written in Markdown, which loads as it nears the screen. The
 *  docs' screenshots use <Shot> instead, which knows each picture's size. */
function Picture({ alt = '', ...props }: ComponentProps<'img'>) {
  // eslint-disable-next-line @next/next/no-img-element -- its size isn't known here, which next/image needs
  return <img alt={alt} loading="lazy" decoding="async" {...props} />;
}

export function getMDXComponents(components?: MDXComponents): MDXComponents {
  return {
    h2: H2,
    h3: H3,
    h4: H4,
    a: Anchor,
    table: Table,
    pre: CodeBlock,
    img: Picture,
    Shot,
    Keys,
    OpenInOffline,
    Needs,
    Options,
    Option,
    Feature,
    Note,
    Warning,
    Steps,
    Step,
    Buttons,
    PageButton,
    GroupCards,
    ...components,
  };
}
