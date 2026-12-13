import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from 'fumadocs-ui/layouts/docs/page';
import { appVersion } from '@/lib/docs/features';
import { getMDXComponents } from '@/lib/docs/mdx';
import { isNew } from '@/lib/docs/labels';
import { source } from '@/lib/docs/source';
import { Label } from '@/lib/docs/label';

// One page of the manual, from its file in content/docs.

export default async function Page({ params }: PageProps<'/docs/[[...slug]]'>) {
  const { slug } = await params;
  const page = source.getPage(slug);
  // proxy.ts answers an unknown address with a 404 before it gets here;
  // this is for an address that reaches the page some other way.
  if (!page) notFound();

  const { body: Body, toc } = await page.data.load();
  const { title, description, draft, since, checked } = page.data;

  return (
    <DocsPage toc={toc}>
      <DocsTitle className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {title}
        {draft && <Label>Draft</Label>}
        {isNew(since, appVersion()) && <Label>New</Label>}
      </DocsTitle>
      <DocsDescription>{description}</DocsDescription>
      <DocsBody>
        <Body components={getMDXComponents()} />
      </DocsBody>
      {checked && (
        <p className="text-sm text-fd-muted-foreground">Last checked with Offlane {checked}.</p>
      )}
    </DocsPage>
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
  };
}
