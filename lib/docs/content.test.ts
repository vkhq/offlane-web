import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { frontmatter } from 'fumadocs-core/content/md/frontmatter';
import { describe, expect, it } from 'vitest';
import { frontmatterSchema } from './frontmatter';
import { GROUPS, TOOL_KINDS } from './groups';
import { TAKEN_NAMES } from './known';
import { checkLinks, readDocFile, urlOf } from './links';

// The checks on the pages themselves, in content/docs. `npm run docs:check`
// runs this file alone; the build would catch some of it too, but later and
// with less said about where.

const CONTENT = join(process.cwd(), 'content/docs');

/** Every page's path inside content/docs, such as (start)/install.mdx. Only
 *  .mdx files are pages, as in source.ts; README.md there is for authors. */
const paths = readdirSync(CONTENT, { recursive: true, encoding: 'utf8' })
  .filter((path) => /\.mdx$/.test(path))
  .map((path) => path.split('\\').join('/'))
  .sort();

const read = (path: string) => readFileSync(join(CONTENT, path), 'utf8');

describe('the pages in content/docs', () => {
  it('are there', () => {
    expect(paths).toContain('(start)/index.mdx');
  });

  it.each(paths)('%s has valid frontmatter', (path) => {
    const result = frontmatterSchema.safeParse(frontmatter(read(path)).data);
    expect(result.success ? [] : result.error.issues.map((issue) => issue.message)).toEqual([]);
  });

  it.each(paths)('%s is in one of the groups', (path) => {
    const folders = path.split('/').slice(0, -1);
    const groups = GROUPS.map(({ id }) => `(${id})`);
    const kinds = TOOL_KINDS.map(({ id }) => `(${id})`);
    // A page about tools in general, such as using-a-tool, sits in (tools)
    // itself, beside the kinds' folders, as the group's meta.json lists it.
    const placed =
      folders[0] === '(tools)'
        ? folders.length === 1 || (folders.length === 2 && kinds.includes(folders[1]))
        : folders.length === 1 && groups.includes(folders[0]);
    expect(placed, 'a page is in a group folder, and a tool in its kind’s folder under (tools)').toBe(true);
  });

  it('each have an address of their own', () => {
    const urls = paths.map(urlOf);
    expect(urls.filter((url, at) => urls.indexOf(url) !== at)).toEqual([]);
  });

  it('take no address that something else under /docs answers', () => {
    const taken = TAKEN_NAMES.map((name) => `/docs/${name}`);
    expect(paths.map(urlOf).filter((url) => taken.includes(url))).toEqual([]);
  });

  it('use nothing under /api, which the site passes to another server', () => {
    expect(paths.filter((path) => /["'(]\/api(\/|["')])/.test(read(path)))).toEqual([]);
  });
});

describe('the links between the pages', () => {
  it('each lead to a page and section that exist', async () => {
    const files = await Promise.all(paths.map((path) => readDocFile(path, read(path))));
    expect(checkLinks(files)).toEqual([]);
  });
});
