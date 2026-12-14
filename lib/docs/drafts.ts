// A page marked `draft: true` is being written. It is built and shown, with a
// Draft label, in development and on staging, so it can be read where it will
// appear; the production site leaves it out entirely: no page, no place in
// the sidebar or in search, and no address that answers.

/**
 * Whether drafts are shown on this build. Vercel names the production
 * deployment's environment 'production'; everything else (preview and
 * staging deployments, `next dev`, a local build) shows them.
 */
export function showsDrafts(vercelEnv: string | undefined = process.env.VERCEL_ENV): boolean {
  return vercelEnv !== 'production';
}

/** Whether a page's frontmatter marks it as a draft. */
export function isDraft(data: { readonly draft?: boolean }): boolean {
  return data.draft === true;
}
