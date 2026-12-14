import { llmsFull } from '@/lib/docs/llms';

// /docs/llms-full.txt: the whole manual as one Markdown file, in the
// sidebar's order, for a language model to read at once. Made as the site is
// built.

export async function GET() {
  return new Response(await llmsFull(), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
