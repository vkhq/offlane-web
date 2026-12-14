import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findNeighbour } from 'fumadocs-core/page-tree';
import { CopyPage } from '@/components/docs/CopyPage';
import { PageFoot } from '@/components/docs/PageFoot';
import { Toc, TocFolded, type TocEntry } from '@/components/docs/Toc';
import { appVersion } from '@/lib/docs/features';
import { markdownPath } from '@/lib/docs/known';
import { getMDXComponents } from '@/lib/docs/mdx';
import { isNew } from '@/lib/docs/labels';
import { source } from '@/lib/docs/source';
import { Label } from '@/lib/docs/label';
import { shareMetadata } from '@/lib/docs/share';

// One page of the manual, from its file in content/docs: its title and
// description, the page itself, and its foot, with its sections listed in
// a column on the right where there is room.

// Every page is built ahead of time, whole, so a move to another page waits
// for that page and shows it at once, rather than showing an empty frame of
// it first. See the Next.js guide to instant navigation.
export const instant = false;

export default async function Page({ params }: PageProps<'/docs/[[...slug]]'>) {
  const { slug } = await params;
  const page = source.getPage(slug);
  // proxy.ts answers an unknown address with a 404 before it gets here;
  // this is for an address that reaches the page some other way.
  if (!page) notFound();

  const { body: Body, toc } = await page.data.load();
  const { title, description, draft, since, checked } = page.data;
  // Main sections only: the smaller headings are mostly messages the app
  // shows, quoted whole, which would crowd the list.
  const sections: TocEntry[] = toc.filter(({ depth }) => depth <= 2);
  const { previous, next } = findNeighbour(source.getPageTree(), page.url);

  return (
    <div className="flex justify-center gap-12 px-5 sm:px-8 lg:px-12 xl:justify-start">
      <article id="content" tabIndex={-1} className="w-full max-w-[36rem] min-w-0 pt-10 pb-8 outline-none sm:pt-14">
        <header className="mb-10">
          <div className="flex items-start justify-between gap-4">
            <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 font-serif text-[2rem] leading-tight font-semibold tracking-tight text-ink sm:text-[2.375rem]">
              {title}
              {draft && <Label>Draft</Label>}
              {isNew(since, appVersion()) && <Label>New</Label>}
            </h1>
            <CopyPage markdown={markdownPath(page.url)} />
          </div>
          <p className="mt-3 text-lg leading-7 text-ink-soft">{description}</p>
        </header>

        {sections.length > 1 && <TocFolded entries={sections} />}

        <div className="docs-prose">
          <Body components={getMDXComponents()} />
        </div>

        <PageFoot title={title} url={page.url} checked={checked} previous={previous} next={next} />
      </article>

      {sections.length > 0 && (
        <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-52 shrink-0 overflow-y-auto pt-14 pb-10 xl:block">
          <Toc entries={sections} />
        </aside>
      )}
    </div>
  );
}

export function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata({
  params,
}: PageProps<'/docs/[[...slug]]'>): Promise<Metadata> {
  const { slug } = await params;
  const page = source.getPage(slug);
  if (!page) notFound();
  return {
    title: page.data.title,
    description: page.data.description,
    // A draft can be read on staging, but is never to be listed.
    robots: page.data.draft ? { index: false } : undefined,
    ...shareMetadata(page),
  };
}
