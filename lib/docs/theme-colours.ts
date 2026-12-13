// The site's colours for what can't read its CSS, such as the share
// pictures: each token's value as app/theme.css sets it, read from the file
// itself so that the two can never drift apart.

/** The colour tokens named, as `css` (app/theme.css) sets them. Throws for
 *  one that isn't there, or isn't written as a hex colour. */
export function themeColours(css: string, names: readonly string[]): Record<string, string> {
  return Object.fromEntries(
    names.map((name) => {
      const value = new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{3,8})\\s*;`).exec(css)?.[1];
      if (!value) throw new Error(`app/theme.css has no --color-${name} written as a hex colour`);
      return [name, value];
    }),
  );
}
