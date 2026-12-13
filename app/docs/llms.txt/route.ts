import { llmsIndex } from '@/lib/docs/llms';

// /docs/llms.txt: the manual's contents for a language model to read, in
// the sidebar's order, each page linked by its Markdown. Made as the site is
// built.

export async function GET() {
  return new Response(await llmsIndex(), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
