import { cacheLife } from 'next/cache';
import { siteUrl } from '@/lib/site';
import { markdownPath } from './known';
import { markdownOf, pagesInOrder } from './pages';

// The manual for language models, as llmstxt.org lays it out: /docs/llms.txt
// lists the pages under the sidebar's headings, each with what it is about
// and a link to its Markdown; /docs/llms-full.txt is every page's Markdown,
// one after another.

const TITLE = 'Offlane Docs';
const SUMMARY =
  'How to use Offlane, a Mac app with everyday tools for video, audio, images, PDFs and text, and a launcher. ' +
  'Files stay on the Mac; nothing is uploaded to be processed.';

/** The address of a page's Markdown, made whole. */
function markdownUrl(url: string): string {
  return siteUrl(markdownPath(url));
}

/** /docs/llms.txt. */
export async function llmsIndex(): Promise<string> {
  'use cache';
  cacheLife('max');
  const lines = [`# ${TITLE}`, '', `> ${SUMMARY}`, ''];
  lines.push(`The whole manual in one file: ${siteUrl('/docs/llms-full.txt')}`, '');
  for (const section of pagesInOrder()) {
    lines.push(`## ${section.heading}`, '');
    for (const page of section.pages) {
      lines.push(`- [${page.data.title}](${markdownUrl(page.url)}): ${page.data.description}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

/** /docs/llms-full.txt. */
export async function llmsFull(): Promise<string> {
  'use cache';
  cacheLife('max');
  const parts = [`# ${TITLE}\n\n> ${SUMMARY}\n`];
  for (const section of pagesInOrder()) {
    for (const page of section.pages) {
      const markdown = await markdownOf(page.path);
      // Each page's own title is the heading it starts with; where it came
      // from follows it, so a reader can link to the page.
      const [title, ...rest] = markdown.split('\n');
      parts.push([title, '', `Source: ${siteUrl(page.url)}`, ...rest].join('\n'));
    }
  }
  return parts.join('\n---\n\n');
}
