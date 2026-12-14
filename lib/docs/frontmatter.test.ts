import { describe, expect, it } from 'vitest';
import { frontmatterSchema } from './frontmatter';

const valid = {
  title: 'Clipboard History',
  description: 'Find and paste anything you copied.',
  covers: ['command:clipboard-history', 'command:paste-plain'],
};

/** The problems the schema finds, as "field: message". */
function problems(data: unknown): string[] {
  const result = frontmatterSchema.safeParse(data);
  return result.success
    ? []
    : result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
}

describe('frontmatter', () => {
  it('takes the required fields alone', () => {
    expect(problems(valid)).toEqual([]);
  });

  it('takes every optional field', () => {
    expect(problems({ ...valid, since: '1.0.0', checked: '1.9.0', draft: true })).toEqual([]);
  });

  it('takes a page that covers no feature', () => {
    expect(problems({ ...valid, covers: [] })).toEqual([]);
  });

  it.each(['title', 'description', 'covers'])('says when %s is missing', (field) => {
    const data: Record<string, unknown> = { ...valid };
    delete data[field];
    expect(problems(data)).toEqual([`${field}: is missing`]);
  });

  it('refuses an empty title', () => {
    expect(problems({ ...valid, title: '  ' })).toEqual(['title: is empty']);
  });

  it('refuses a feature id without its kind', () => {
    expect(problems({ ...valid, covers: ['compress-video'] })).toEqual([
      'covers.0: must be a feature id such as tool:compress-video',
    ]);
  });

  it('refuses a version that YAML read as a number', () => {
    expect(problems({ ...valid, since: 1.9 })).toEqual([
      'since: must be a version in quotes or plain, such as 1.9.0',
    ]);
  });

  it('refuses a misspelt field rather than dropping it', () => {
    expect(problems({ ...valid, drafts: true })).toHaveLength(1);
  });

  it('refuses a draft that is not true or false', () => {
    expect(problems({ ...valid, draft: 'yes' })).toEqual(['draft: must be true or false']);
  });
});
