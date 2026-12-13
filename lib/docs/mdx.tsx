import type { MDXComponents } from 'mdx/types';
import defaultMdxComponents from 'fumadocs-ui/mdx';

// The components a page in content/docs can use without importing them. The
// docs' own blocks (<Shot>, <Keys> and the rest) are added to this list as
// they are written.

export function getMDXComponents(components?: MDXComponents): MDXComponents {
  return {
    ...defaultMdxComponents,
    ...components,
  };
}
