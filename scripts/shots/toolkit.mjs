// Lays out the Media toolkit by hand, for when the app's own install can't
// download it: the site the app fetches its Mac build of FFmpeg from stopped
// answering. The runner tries the app's install first, once, and comes here
// only when that fails, so this retires itself once the download works again.
//
// It writes what the app's installer would: a folder per install inside
// ~/Library/Application Support/Offlane/toolkits/media, and current.json
// pointing at it. Every check the installer makes is made here too, and
// nothing is written unless all of them pass: FFmpeg must be the full (GPL)
// build, FFprobe must answer, and the camera RAW reader must be the very zip
// the app pins, by its hash, and answer as the app expects. FFmpeg itself
// comes from Homebrew's ffmpeg-full, which has the subtitle renderer that
// burning in subtitles needs.

import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** Where the app keeps its toolkits, as the core's ToolkitStore has it. */
const ROOT = path.join(homedir(), 'Library/Application Support/Offlane/toolkits');
const MEDIA = path.join(ROOT, 'media');

/**
 * The camera RAW reader, as the core at the docs' version pins it
 * (src/toolkits/catalog.ts, RAW_RELEASE and rawAddition): the same zip,
 * hash and folder, so the app sees it as its own build and offers no update.
 */
const RAW = {
  url: 'https://github.com/vkhq/offlane-toolkits/releases/download/raw-0.22.3-r2/raw-0.22.3-r2-mac-arm64.zip',
  sha256: '5210d1179371d66a011d793ce07f2428fe6ea8b020f2fa1b22f92b023ce37d47',
  folder: 'offlane-raw-2',
  program: 'offlane-raw-2/bin/offlane-raw',
  expect: /^offlane-raw 2 \(LibRaw /m,
};

/**
 * Runs a program and gives back what it printed, both streams together, as
 * the installer reads a check's answer.
 * @param {string} file
 * @param {string[]} args
 */
async function output(file, args) {
  const { stdout, stderr } = await run(file, args, { maxBuffer: 16 * 1024 * 1024 });
  return `${stdout}\n${stderr}`;
}

/** Bytes on disk under a folder, as the installer counts a build's size. */
async function sizeOf(dir) {
  let total = 0;
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) total += (await stat(path.join(entry.parentPath, entry.name))).size;
  }
  return total;
}

/**
 * Installs FFmpeg with Homebrew and lays the Media toolkit out as the app's
 * installer would. Throws, in words, if any check fails; nothing the app
 * reads is changed until all have passed.
 * @param {(line: string) => void} log
 */
export async function layOutMediaToolkit(log) {
  if (process.platform !== 'darwin' || process.arch !== 'arm64') {
    throw new Error('The Media toolkit is laid out by hand only on a Mac with Apple silicon.');
  }
  log('Installing ffmpeg-full with Homebrew.');
  await run('brew', ['install', '--quiet', 'ffmpeg-full'], {
    env: { ...process.env, HOMEBREW_NO_AUTO_UPDATE: '1', HOMEBREW_NO_INSTALL_CLEANUP: '1' },
    maxBuffer: 64 * 1024 * 1024,
    timeout: 30 * 60_000,
  });
  const prefix = (await run('brew', ['--prefix', 'ffmpeg-full'])).stdout.trim();

  // Staged beside the builds, as the installer does, so the last move is a
  // rename on the same disk.
  const staging = path.join(MEDIA, `.staging-${Date.now()}`);
  const out = path.join(staging, 'out');
  await mkdir(out, { recursive: true });
  try {
    // The programs themselves, not Homebrew's links to them: the app's
    // installer accepts only plain files.
    for (const name of ['ffmpeg', 'ffprobe']) {
      await cp(path.join(prefix, 'bin', name), path.join(out, name), { dereference: true });
    }
    const licence = path.join(prefix, 'LICENSE.md');
    if (existsSync(licence)) {
      await mkdir(path.join(out, 'licenses'), { recursive: true });
      await cp(licence, path.join(out, 'licenses/FFmpeg-LICENSE.md'), { dereference: true });
    }

    // The installer's checks for the full build: it must say it is GPL, and
    // FFprobe must answer with its version.
    if (!/--enable-gpl/.test(await output(path.join(out, 'ffmpeg'), ['-hide_banner', '-buildconf']))) {
      throw new Error('Homebrew’s FFmpeg isn’t the full (GPL) build.');
    }
    const probe = await output(path.join(out, 'ffprobe'), ['-version']);
    if (!/^ffprobe version/m.test(probe)) throw new Error('Homebrew’s FFprobe doesn’t answer with its version.');
    // Burning in subtitles draws them with libass's filter.
    if (!/\bsubtitles\b/.test(await output(path.join(out, 'ffmpeg'), ['-hide_banner', '-filters']))) {
      throw new Error('Homebrew’s FFmpeg has no subtitles filter.');
    }
    // The version as the app's catalogue names its builds, by series: 9.0.
    const full = /ffmpeg version (\d+\.\d+)/.exec(await output(path.join(out, 'ffmpeg'), ['-version']))?.[1];
    if (!full) throw new Error('Homebrew’s FFmpeg doesn’t say its version.');

    // The camera RAW reader, fetched as the app fetches it and refused
    // unless it is the build the app pins.
    log('Fetching the camera RAW reader.');
    const response = await fetch(RAW.url, { redirect: 'follow' });
    if (!response.ok) throw new Error(`The camera RAW reader couldn’t be downloaded (HTTP ${response.status}).`);
    const zip = Buffer.from(await response.arrayBuffer());
    if (createHash('sha256').update(zip).digest('hex') !== RAW.sha256) {
      throw new Error('The camera RAW reader didn’t match its checksum.');
    }
    const zipFile = path.join(staging, 'raw.zip');
    await writeFile(zipFile, zip);
    await mkdir(path.join(out, RAW.folder), { recursive: true });
    await run('ditto', ['-x', '-k', zipFile, path.join(out, RAW.folder)]);
    const raw = path.join(out, RAW.program);
    if (!existsSync(raw)) throw new Error('The camera RAW reader’s zip has no bin/offlane-raw.');
    await run('chmod', ['755', raw, path.join(out, 'ffmpeg'), path.join(out, 'ffprobe')]);
    await run('xattr', ['-dr', 'com.apple.quarantine', out]).catch(() => {});
    if (!RAW.expect.test(await output(raw, ['--version']))) {
      throw new Error('The camera RAW reader isn’t the expected build.');
    }

    // Moved into place and pointed at, as the installer's last step does.
    const folder = `gpl-${full}-${Date.now()}`;
    await mkdir(MEDIA, { recursive: true });
    await rename(out, path.join(MEDIA, folder));
    const pointer = {
      variant: 'gpl',
      version: full,
      dir: folder,
      binaries: { ffmpeg: 'ffmpeg', ffprobe: 'ffprobe', 'offlane-raw': RAW.program },
      size: await sizeOf(path.join(MEDIA, folder)),
    };
    const temporary = path.join(MEDIA, 'current.json.tmp');
    await writeFile(temporary, `${JSON.stringify(pointer)}\n`);
    await rename(temporary, path.join(MEDIA, 'current.json'));
    // Earlier builds nothing points at any more, as the installer clears.
    for (const entry of await readdir(MEDIA)) {
      if (entry !== folder && entry !== 'current.json') await rm(path.join(MEDIA, entry), { recursive: true, force: true });
    }
    log(`The Media toolkit is laid out: FFmpeg ${full} from Homebrew, ${JSON.stringify(pointer)}.`);
    return pointer;
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

/** What current.json says now, or null when the toolkit isn't installed. */
export async function mediaPointer() {
  try {
    return JSON.parse(await readFile(path.join(MEDIA, 'current.json'), 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Makes the talk Cut by Words and Cut Silences are shown with: the desk
 * picture held still over the spoken clip, said twice with a pause between,
 * so there are words to strike out and a silence to cut. It is made with the
 * toolkit's own FFmpeg, once the toolkit is there, since the spoken clip is
 * itself made on the Mac.
 * @param {string} samples the folder the samples are opened from
 */
export async function makeTalk(samples) {
  const talk = path.join(samples, 'Harbour talk.mp4');
  if (existsSync(talk)) return;
  const pointer = await mediaPointer();
  if (!pointer) throw new Error('The Media toolkit isn’t installed, so the talk can’t be made.');
  const ffmpeg = path.join(MEDIA, pointer.dir, pointer.binaries.ffmpeg);
  await run(ffmpeg, [
    '-y',
    '-loop', '1', '-framerate', '25', '-i', path.join(samples, 'Desk.jpg'),
    '-i', path.join(samples, 'Voice memo.m4a'),
    '-f', 'lavfi', '-t', '4', '-i', 'anullsrc=r=44100:cl=mono',
    '-filter_complex',
    '[1:a]aresample=44100,aformat=channel_layouts=mono[first];' +
      '[1:a]aresample=44100,aformat=channel_layouts=mono[again];' +
      '[first][2:a][again]concat=n=3:v=0:a=1[a];' +
      '[0:v]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,format=yuv420p[v]',
    '-map', '[v]', '-map', '[a]', '-shortest',
    '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-c:a', 'aac', '-b:a', '128k',
    talk,
  ], { maxBuffer: 16 * 1024 * 1024 });
}
