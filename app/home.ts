import { TOOL_KINDS } from '@/lib/docs/groups';
import { getShot, shotUrl } from '@/lib/docs/shots';
import video from '@/content/docs/(tools)/(video)/meta.json';
import audio from '@/content/docs/(tools)/(audio)/meta.json';
import images from '@/content/docs/(tools)/(images)/meta.json';
import pdf from '@/content/docs/(tools)/(pdf)/meta.json';
import text from '@/content/docs/(tools)/(text)/meta.json';
import files from '@/content/docs/(tools)/(files)/meta.json';

// What the home page is made of, apart from its words: where it links, the
// pictures it shows and the commands it gives. They are kept here, out of
// the page itself, so that the test beside it can check each one against
// the manual and the files there are.

/** The page's headline, which its share picture repeats. */
export const HEADLINE = 'The small jobs with your files, done on your own Mac.';

/** What Offlane is, in the manual's own words: under the headline, and as
 *  the page's description. */
export const SUMMARY =
  'Offlane is an app for your Mac with tools for video, audio, images, PDFs and text, and a launcher that opens over any app.';

/** The newest release's disk image, which the release always names this way. */
export const DOWNLOAD = 'https://github.com/vkhq/offlane-app/releases/latest/download/Offlane-mac-arm64.dmg';

export const GITHUB = 'https://github.com/vkhq/offlane-app';

/** The licence as the terms page links to it. */
export const LICENCE = 'https://github.com/vkhq/offlane-app/blob/main/LICENSE';

export const CONTACT = 'offlaneapp@gmail.com';

/** The Homebrew commands, exactly as the manual's Install page gives them.
 *  The test beside this file fails if the two ever differ. */
export const HOMEBREW = ['brew tap vkhq/tap', 'brew trust --cask vkhq/tap/offlane', 'brew install --cask offlane'].join(
  '\n',
);

/** Each kind of tool's pages, in the sidebar's order, from its meta.json. */
const KIND_PAGES: Readonly<Record<string, { readonly pages: readonly string[] }>> = {
  video,
  audio,
  images,
  pdf,
  text,
  files,
};

export interface KindLink {
  readonly name: string;
  readonly href: string;
}

/**
 * Each kind of tool with a link to its group in the manual. A kind has no
 * page of its own, so the link goes where the manual's own cards for a
 * group go: to its first page, with the group open beside it in the sidebar.
 */
export const KIND_LINKS: readonly KindLink[] = TOOL_KINDS.flatMap((kind) => {
  const first = KIND_PAGES[kind.id]?.pages.find((page) => page !== '...');
  return first ? [{ name: kind.name, href: `/docs/${first}` }] : [];
});

export interface Picture {
  readonly src: string;
  readonly alt: string;
  /** Its size in points, the size it is drawn at on a wide screen. */
  readonly width: number;
  readonly height: number;
}

/** A screenshot from content/shots.json, by id, so that a picture taken
 *  again is used as soon as it is there. A missing one stops the build,
 *  rather than leave a hole in the page. */
function picture(id: string, alt: string): Picture {
  const shot = getShot(id);
  if (!shot) throw new Error(`content/shots.json has no picture "${id}" for the home page.`);
  return { src: shotUrl(shot), alt, width: shot.width, height: shot.height };
}

export const PICTURES = {
  opening: picture(
    'tool:compress-images-result',
    'Offlane’s window after Compress Images has run on three photos: a card for each new file with its name, JPG, its size and 77% smaller, a Show in Finder button on each, and What’s next? below them.',
  ),
  tools: picture(
    'tool:images-to-pdf-result',
    'Images to PDF after it has run: four pictures in order as pages, the options beside them, “The 4 pictures aren’t changed.” under the button, and along the foot “PDF made Harbour morning.pdf · 4 pages” with Show in Finder, Open and What’s Next?.',
  ),
  launcher: picture(
    'launcher-search',
    'The launcher with “comp” typed: Compress Images, Compress PDF and Compress Video at the top of Results, other tools under them, and matching System Settings below.',
  ),
  mac: picture(
    'tool:merge-pdfs-result',
    'Merge PDFs after it has run: three PDFs side by side, “The 3 PDFs aren’t changed.” under the Merge 3 PDFs button, and along the foot “Merged Invoice 0142-merged.pdf · 7 pages” with Show in Finder, Open and What’s Next?.',
  ),
} as const;

/** The pages of the manual and the site that the home page links to,
 *  beyond the kinds of tool, so that the test can check each is there. */
export const LINKS = {
  install: '/docs/install',
  usingATool: '/docs/using-a-tool',
  whatsNext: '/docs/results#carry-a-result-on-to-another-tool',
  toolkits: '/docs/toolkits#install-the-media-toolkit',
  launcher: '/docs/launcher',
  storage: '/docs/storage-and-privacy',
  privacy: '/privacy',
  terms: '/terms',
  docs: '/docs',
} as const;
