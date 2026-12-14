// Writes a run's summary for GitHub, as Markdown: the shots that failed and
// why, then a contact sheet of every picture the run added or changed,
// linked to the commit that holds them.
//
//   node scripts/shots/summary.ts <report folder> <owner/repo> <commit>

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [report, repository, commit] = process.argv.slice(2);
if (!report || !repository || !commit) throw new Error('say the report folder, the repository and the commit');

interface Result {
  id: string;
  status: string;
  file?: string;
}

const failures = join(report, 'failures.md');
if (existsSync(failures)) console.log(readFileSync(failures, 'utf8'));

const results = JSON.parse(readFileSync(join(report, 'results.json'), 'utf8')) as Result[];
const taken = results.filter((result) => (result.status === 'new' || result.status === 'changed') && result.file);
if (taken.length > 0) {
  console.log(`\n### New and changed pictures\n`);
  const cells = taken.map(
    ({ id, file }) =>
      `<a href="https://github.com/${repository}/blob/${commit}/public/shots/${encodeURIComponent(file!)}"><img src="https://raw.githubusercontent.com/${repository}/${commit}/public/shots/${encodeURIComponent(file!)}" width="240" alt="${id}"></a><br><sub>${id}</sub>`,
  );
  // Four to a row.
  console.log('| | | | |\n| --- | --- | --- | --- |');
  for (let i = 0; i < cells.length; i += 4) {
    const row = cells.slice(i, i + 4);
    console.log(`| ${[...row, ...Array(4 - row.length).fill(' ')].join(' | ')} |`);
  }
}
