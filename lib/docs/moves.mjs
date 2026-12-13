// @ts-check

// content/moved.json: the ids of features and the names of pages that have
// changed, each with the one that took its place. The app links to
// /docs/go/<feature id> from every version it has ever shipped, and people
// keep old addresses, so neither may ever stop working.
//
//   { "features": { "tool:old-id": "tool:new-id" }, "pages": { "old-name": "new-name" } }
//
// This file is plain JavaScript so that docs:check, which node runs alone,
// follows the moves exactly as the site does.

/** Where a chain of moves ends, stopping at a loop rather than going round
 *  it for ever. */
export function followMoves(/** @type {string} */ id, /** @type {Readonly<Record<string, string>>} */ moves) {
  const seen = new Set([id]);
  let at = id;
  while (Object.hasOwn(moves, at) && !seen.has(moves[at])) {
    at = moves[at];
    seen.add(at);
  }
  return at;
}
