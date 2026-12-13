import { z } from 'zod';

// What the top of every page in content/docs must say. The collection in
// source.ts checks each file against this as the site is built; the error it
// throws names the file, so a page with a missing or misspelt field stops the
// build and says which page to fix.

/** A feature's id, as content/features.json gives it: its kind, a colon and
 *  a lower-case name, such as `tool:compress-video`. */
export const FEATURE_ID = /^(tool|command|card|tweak|topic):[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** An app version such as 1.9.0. */
const VERSION = /^\d+\.\d+\.\d+$/;

/** Says "is missing" when the field isn't there at all, which is far more
 *  common than one of the wrong type. */
function missing(expected: string) {
  return (issue: { input?: unknown }) =>
    issue.input === undefined ? 'is missing' : `must be ${expected}`;
}

const text = z.string({ error: missing('text') }).trim().min(1, 'is empty');

const version = z
  .string({ error: missing('a version in quotes or plain, such as 1.9.0') })
  .regex(VERSION, 'must be a version such as 1.9.0');

export const frontmatterSchema = z
  .object({
    title: text,
    description: text,
    // Required even when empty, so that a page says on purpose that it
    // covers no feature, rather than forgetting to say which.
    covers: z.array(
      z.string().regex(FEATURE_ID, 'must be a feature id such as tool:compress-video'),
      { error: missing('a list, such as [tool:compress-video] or []') },
    ),
    since: version.optional(),
    checked: version.optional(),
    draft: z.boolean({ error: 'must be true or false' }).optional(),
  })
  // An unknown field is most often a known one misspelt, which would
  // otherwise be dropped without a word.
  .strict();

export type Frontmatter = z.infer<typeof frontmatterSchema>;
