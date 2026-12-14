// When a page is labelled New: when the feature it is about came in the
// app's current minor version (1.9.0 to 1.9.x), as content/features.json
// gives it. A patch release doesn't make a page new again.

/** A version's major and minor numbers, or null if it isn't a version. */
function minorOf(version: string): string | null {
  const match = /^(\d+)\.(\d+)\.\d+$/.exec(version);
  return match ? `${Number(match[1])}.${Number(match[2])}` : null;
}

/** Whether a page whose feature came in `since` is new in app version `app`. */
export function isNew(since: string | undefined, app: string): boolean {
  if (!since) return false;
  const current = minorOf(app);
  return current !== null && minorOf(since) === current;
}
