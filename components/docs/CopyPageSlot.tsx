// The place beside a page's title for its Copy Page button, which copies
// the page as Markdown (from /docs/<name>.md). The button is not part of
// the docs' look, and is built along with the Markdown itself; until then
// this draws nothing. Whatever it becomes, it is given the page's title and
// the address of its Markdown, and sits at the right of the title's row.

export interface CopyPageSlotProps {
  readonly title: string;
  /** The page's Markdown, such as /docs/install.md. */
  readonly markdownUrl: string;
}

export function CopyPageSlot(props: CopyPageSlotProps) {
  void props;
  return null;
}
