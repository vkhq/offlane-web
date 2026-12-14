// The tools that are off until a person turns them on: those whose manifest
// in Offlane's core has `enabledBy`. The docs leave them out, so no picture
// may show one. They are read from the core's source at the release the
// docs describe, and never written out.

import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, readdir, rename, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

/**
 * @param {string} core the core's version, such as 1.41.0
 * @returns {Promise<{ id: string, name: string, needs: string, program: string }[]>}
 */
export async function hiddenTools(core) {
  const folder = await mkdtemp(path.join(tmpdir(), 'core-'));
  try {
    await run('git', ['clone', '--quiet', '--depth', '1', '--branch', `v${core}`, 'https://github.com/vkhq/offlane-core', folder]);
    const names = await readProgramNames(path.join(folder, 'shared/externalTools.ts'));
    return (await readHidden(path.join(folder, 'tools'))).map((tool) => ({ ...tool, program: names[tool.needs] ?? tool.needs }));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

/**
 * The tools with `enabledBy` among the manifests in a core's tools folder.
 * @param {string} tools
 */
export async function readHidden(tools) {
  const found = [];
  for (const name of await readdir(tools, { recursive: true })) {
    if (path.basename(name) !== 'manifest.ts' || !name.includes(path.sep)) continue;
    const source = await readFile(path.join(tools, name), 'utf8');
    const needs = /\benabledBy:\s*'([^']+)'/.exec(source)?.[1];
    if (!needs) continue;
    const id = /\bid:\s*'([^']+)'/.exec(source)?.[1] ?? '';
    const title = /\bname:\s*'([^']+)'/.exec(source)?.[1] ?? '';
    found.push({ id, name: title, needs });
  }
  return found;
}

/**
 * The names the programs that turn tools on go by, by their ids, as the
 * core's shared/externalTools.ts lists them in externalToolNames: what a
 * page says when it names one.
 * @param {string} file
 * @returns {Promise<Record<string, string>>}
 */
export async function readProgramNames(file) {
  const source = await readFile(file, 'utf8').catch(() => '');
  const list = /externalToolNames[^=]*=\s*\{([^}]*)\}/.exec(source)?.[1] ?? '';
  return Object.fromEntries([...list.matchAll(/([\w$]+)\s*:\s*'([^']+)'/g)].map((match) => [match[1], match[2]]));
}

/**
 * Takes the programs that turn hidden tools on off the Mac that takes the
 * pictures, before the app starts, wherever the app would look for them
 * (src/engine/external.ts in the core): the app names one it finds, in
 * Settings, and no picture may. Homebrew's copy is uninstalled; one found
 * anywhere else is renamed, so that it no longer answers to its name.
 * @param {{ program: string }[]} tools
 */
export async function removePrograms(tools) {
  if (process.platform !== 'darwin') return;
  const home = homedir();
  const shellPath = await run('/bin/zsh', ['-ilc', 'printf %s "$PATH"'], { timeout: 20_000 })
    .then(({ stdout }) => stdout.split(':'))
    .catch(() => []);
  const pythonBins = await readdir(path.join(home, 'Library/Python'))
    .then((versions) => versions.map((version) => path.join(home, 'Library/Python', version, 'bin')))
    .catch(() => []);
  const folders = [
    ...new Set([
      ...(process.env.PATH ?? '').split(':'),
      ...shellPath,
      '/opt/homebrew/bin',
      '/usr/local/bin',
      '/opt/local/bin',
      path.join(home, '.local/bin'),
      path.join(home, 'bin'),
      path.join(home, '.pyenv/shims'),
      path.join(home, '.asdf/shims'),
      path.join(home, '.local/share/mise/shims'),
      ...pythonBins,
    ]),
  ].filter((folder) => path.isAbsolute(folder));
  for (const { program } of tools) {
    if (!/^[\w.-]+$/.test(program)) continue;
    await run('brew', ['uninstall', '--force', '--ignore-dependencies', program], { timeout: 300_000 }).catch(() => {});
    for (const folder of folders) {
      const file = path.join(folder, program);
      if (!existsSync(file)) continue;
      await rename(file, `${file}.off`).catch(() => run('sudo', ['mv', file, `${file}.off`]).catch(() => {}));
      if (existsSync(file)) throw new Error(`A program that turns a hidden tool on is still at ${file}.`);
    }
  }
}
