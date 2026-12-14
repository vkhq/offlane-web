import type { Metadata, Viewport } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SHARE_SIZE } from '@/lib/docs/share';
import { siteUrl } from '@/lib/site';
import { CopyCommands } from './CopyCommands';
import {
  CONTACT,
  DOWNLOAD,
  GITHUB,
  HEADLINE,
  HOMEBREW,
  KIND_LINKS,
  LICENCE,
  LINKS,
  PICTURES,
  SUMMARY,
  type Picture,
} from './home';

// The home page: what Offlane is, a picture of it at work, the three things
// a stranger most needs to know about it, and how to install it. It is drawn
// once, as the site is built, and needs no JavaScript but for the Copy
// button. Like /privacy and /terms it is light only, so it says so to the
// browser, which then draws its own parts (such as scroll bars) to match.

const TITLE = 'Offlane: small jobs with your files, on your own Mac';

export const metadata: Metadata = {
  title: TITLE,
  description: `${SUMMARY} Your files stay on your Mac.`,
  alternates: { canonical: siteUrl('/') },
  openGraph: {
    type: 'website',
    siteName: 'Offlane',
    url: siteUrl('/'),
    title: TITLE,
    description: SUMMARY,
    images: [{ url: siteUrl('/og'), ...SHARE_SIZE, alt: HEADLINE }],
  },
  twitter: { card: 'summary_large_image', images: [{ url: siteUrl('/og'), alt: HEADLINE }] },
};

export const viewport: Viewport = { colorScheme: 'light' };

/** The outline every link and button shows when the keyboard reaches it. */
const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';

/** A link in running text, or one standing on its own line. */
const TEXT_LINK = `rounded-sm font-medium text-ink underline decoration-line underline-offset-4 transition-colors hover:decoration-ink motion-reduce:transition-none ${FOCUS}`;

/** A link in the header or footer: 44px tall, so it is easy to tap. */
const BAR_LINK = `inline-flex min-h-11 items-center rounded-lg px-2.5 text-ink-soft transition-colors hover:text-ink motion-reduce:transition-none ${FOCUS}`;

/** The page's main button. It is the only thing in the brand's red, at the
 *  shade that keeps white text above 4.5:1. */
function DownloadButton({ children }: { readonly children: ReactNode }) {
  return (
    <a
      href={DOWNLOAD}
      className={`inline-flex min-h-12 items-center justify-center rounded-xl bg-brand-strong px-6 text-base font-medium text-white transition-shadow hover:shadow-lift motion-reduce:transition-none ${FOCUS}`}
    >
      {children}
    </a>
  );
}

/** "Other ways to install", beside the main button. */
function OtherWays() {
  return (
    <Link href={LINKS.install} className={`inline-flex min-h-12 items-center ${TEXT_LINK}`}>
      Other ways to install
    </Link>
  );
}

/** Where each picture is cut to on a phone or a tablet, where the whole
 *  window would be too small to read: a slice of it (tall on a phone, wider
 *  on a tablet), at a size its words can be read at, from the part of the
 *  window where the work is. Written out in full so that Tailwind finds each
 *  class. */
const NARROW_CROP: Readonly<Record<keyof typeof PICTURES, string>> = {
  opening: 'max-lg:object-[70%_50%]',
  tools: 'max-lg:object-right',
  launcher: 'max-lg:object-left',
  mac: 'max-lg:object-right',
};

/** The launcher is a smaller window than the others, so from a tablet up it
 *  is kept to its own size rather than drawn larger and softer. */
const WIDE_LIMIT: Readonly<Record<keyof typeof PICTURES, string>> = {
  opening: '',
  tools: '',
  launcher: 'md:max-w-[750px]',
  mac: '',
};

/**
 * A screenshot on a soft frame. Each file has twice the pixels of its size
 * in points, so it is used as it is, sharp on a Retina screen, rather than
 * made again by the image service. Only the first is loaded at once; the
 * others wait until they are near the screen.
 */
function Screenshot({ name, first = false }: { readonly name: keyof typeof PICTURES; readonly first?: boolean }) {
  const picture: Picture = PICTURES[name];
  return (
    <div className="flex justify-center rounded-2xl border border-hairline bg-card p-2 sm:p-5 lg:p-8">
      <Image
        src={picture.src}
        alt={picture.alt}
        width={picture.width}
        height={picture.height}
        unoptimized
        loading={first ? 'eager' : 'lazy'}
        fetchPriority={first ? 'high' : undefined}
        className={`h-auto w-full rounded-lg max-md:aspect-[2/3] md:max-lg:aspect-[4/3] max-lg:object-cover ${NARROW_CROP[name]} ${WIDE_LIMIT[name]}`}
      />
    </div>
  );
}

interface FeatureProps {
  readonly id: string;
  readonly title: string;
  readonly picture: keyof typeof PICTURES;
  readonly children: ReactNode;
}

/** One of the page's sections: its heading beside a few words, and a large
 *  picture under them. */
function Feature({ id, title, picture, children }: FeatureProps) {
  return (
    <section aria-labelledby={id} className="border-t border-hairline py-20 sm:py-28">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <h2 id={id} className="font-serif text-3xl leading-tight font-semibold tracking-tight text-balance text-ink sm:text-4xl">
          {title}
        </h2>
        <div className="flex max-w-2xl flex-col gap-5 text-lg leading-8 text-ink-soft">{children}</div>
      </div>
      <div className="mt-12 sm:mt-16">
        <Screenshot name={picture} />
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-canvas text-ink">
      <a
        href="#main"
        className="sr-only rounded-xl bg-ink px-4 py-3 font-medium text-canvas focus:not-sr-only focus:inline-flex focus:min-h-11 focus:items-center focus:absolute focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to the page
      </a>

      <header className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className={`-ml-1 flex min-h-11 items-center gap-2.5 rounded-lg px-1 ${FOCUS}`}>
          {/* The mark says nothing the name beside it doesn't, so only the
              name has words for a screen reader, as in the docs' header. */}
          <Image src="/brand/offlane-mark.png" alt="" width={26} height={26} unoptimized loading="eager" />
          <Image
            src="/brand/offlane-wordmark.png"
            alt="Offlane"
            width={78}
            height={18}
            unoptimized
            loading="eager"
            className="max-[359px]:hidden translate-y-px"
          />
        </Link>
        <nav aria-label="Pages" className="ml-auto">
          <ul className="flex items-center gap-0.5 text-[0.9375rem] sm:gap-2">
            <li>
              <Link href={LINKS.docs} className={BAR_LINK}>
                Docs
              </Link>
            </li>
            {/* On a phone there is room for only two links beside the name;
                GitHub is in the footer as well. */}
            <li className="max-sm:hidden">
              <a href={GITHUB} className={BAR_LINK}>
                GitHub
              </a>
            </li>
            <li className="ml-1.5">
              <a
                href={DOWNLOAD}
                className={`inline-flex min-h-11 items-center rounded-xl bg-ink px-4 font-medium text-canvas transition-shadow hover:shadow-lift motion-reduce:transition-none ${FOCUS}`}
              >
                Download
              </a>
            </li>
          </ul>
        </nav>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 lg:px-8">
        <section aria-labelledby="opening" className="pt-14 pb-20 sm:pt-24 sm:pb-28">
          <div className="max-w-3xl">
            <h1
              id="opening"
              className="font-serif text-4xl leading-[1.08] font-semibold tracking-tight text-balance text-ink sm:text-6xl"
            >
              {HEADLINE}
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-pretty text-ink-soft sm:text-xl sm:leading-9">
              {SUMMARY}
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3">
              <DownloadButton>Download for Mac</DownloadButton>
              <OtherWays />
            </div>
            <p className="mt-4 text-sm text-ink-soft">For Macs with Apple silicon, macOS 13 or later.</p>
          </div>
          <div className="mt-14 sm:mt-20">
            <Screenshot name="opening" first />
          </div>
        </section>

        <Feature id="tools" title="Add files, choose a few options, click one button" picture="tools">
          <p>
            Every tool works the same way, on one file or many. When it is done, <strong className="font-medium text-ink">What’s next?</strong> carries
            the new file straight on to another tool, without saving it and adding it again.
          </p>
          <ul aria-label="The tools by kind of file" className="flex flex-wrap gap-x-5 gap-y-1">
            {KIND_LINKS.map((kind) => (
              <li key={kind.href}>
                <Link href={kind.href} className={`inline-flex min-h-11 items-center ${TEXT_LINK}`}>
                  {kind.name}
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-base leading-7">
            Most video and audio tools need the Media toolkit, which a new install can’t download at the moment.
          </p>
          <p className="flex flex-wrap gap-x-7">
            <Link href={LINKS.usingATool} className={`inline-flex min-h-11 items-center ${TEXT_LINK}`}>
              Using a tool
            </Link>
            <Link href={LINKS.whatsNext} className={`inline-flex min-h-11 items-center ${TEXT_LINK}`}>
              What’s next?
            </Link>
            <Link href={LINKS.toolkits} className={`inline-flex min-h-11 items-center ${TEXT_LINK}`}>
              Toolkits
            </Link>
          </p>
        </Feature>

        <Feature id="launcher" title="A launcher over every app" picture="launcher">
          <p>
            Press <kbd className="rounded-md border border-line bg-card px-1.5 py-0.5 font-sans text-base text-ink">⌥Space</kbd> in any
            app to open apps, run Offlane’s tools and commands, work out sums, find files and paste from your clipboard history.
          </p>
          <p>
            <Link href={LINKS.launcher} className={`inline-flex min-h-11 items-center ${TEXT_LINK}`}>
              The launcher
            </Link>
          </p>
        </Feature>

        <Feature id="your-mac" title="Your files stay on your Mac" picture="mac">
          <p>
            Nothing is uploaded to be worked on. A tool makes a new file and leaves yours as it is, but for Batch Rename, which renames
            your files where they are and can undo it once.
          </p>
          <p className="flex flex-wrap gap-x-7">
            <Link href={LINKS.storage} className={`inline-flex min-h-11 items-center ${TEXT_LINK}`}>
              Storage and privacy
            </Link>
            <Link href={LINKS.privacy} className={`inline-flex min-h-11 items-center ${TEXT_LINK}`}>
              Privacy
            </Link>
          </p>
        </Feature>

        <section aria-labelledby="install" className="border-t border-hairline py-20 sm:py-28">
          <div className="mx-auto flex max-w-2xl flex-col gap-6">
            <h2 id="install" className="font-serif text-3xl leading-tight font-semibold tracking-tight text-balance text-ink sm:text-4xl">
              Install it
            </h2>
            <p className="text-lg leading-8 text-ink-soft">With Homebrew:</p>
            <CopyCommands commands={HOMEBREW} />
            <p className="mt-4 text-lg leading-8 text-ink-soft">Or download it, open the disk image and drag Offlane onto Applications.</p>
            <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
              <DownloadButton>Download for Mac</DownloadButton>
              <OtherWays />
            </div>
            <p className="text-sm text-ink-soft">For Macs with Apple silicon, macOS 13 or later.</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-hairline">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 text-[0.9375rem] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <nav aria-label="Footer">
            <ul className="-ml-2.5 flex flex-wrap items-center">
              <li>
                <Link href={LINKS.docs} className={BAR_LINK}>
                  Docs
                </Link>
              </li>
              <li>
                <a href={GITHUB} className={BAR_LINK}>
                  GitHub
                </a>
              </li>
              <li>
                <Link href={LINKS.privacy} className={BAR_LINK}>
                  Privacy
                </Link>
              </li>
              <li>
                <Link href={LINKS.terms} className={BAR_LINK}>
                  Terms
                </Link>
              </li>
              <li>
                <a href={`mailto:${CONTACT}`} className={BAR_LINK}>
                  {CONTACT}
                </a>
              </li>
            </ul>
          </nav>
          <p className="text-ink-soft">
            Open source,{' '}
            <a
              href={LICENCE}
              className={`inline-flex min-h-11 items-center rounded-sm underline decoration-line underline-offset-4 transition-colors hover:text-ink hover:decoration-ink motion-reduce:transition-none ${FOCUS}`}
            >
              GPL-3.0-or-later
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
