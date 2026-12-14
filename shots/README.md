# Screenshots

The docs' screenshots are taken by a script from the released app, on one of GitHub's Macs, never by hand. Each one is described by a small file here, `shots/<name>.ts`, which says what to open and what to press before the picture is taken. The Shots workflow (`.github/workflows/shots.yml`) installs the app, runs `scripts/shots/run.ts`, and commits the pictures it took to the same branch: `public/shots/<id>.<hash>.webp`, listed with their sizes in `content/shots.json`.

A page shows a picture with `<Shot id="..." alt="..." />`. Only pictures a page shows are kept, since the docs' check refuses one that no page shows; the others are in the run's report, to be looked at.

## Adding a shot

1. Put the `<Shot id="settings-privacy" alt="..." />` on your page, with alt text that says exactly what it shows.
2. Add `shots/settings-privacy.ts`:

   ```ts
   import type { Shot } from '../scripts/shots/types.ts';

   // Settings, open at Privacy.
   const shot: Shot = {
     id: 'settings-privacy',
     window: 'main',
     steps: (h) => h.openSettings('privacy'),
   };

   export default shot;
   ```

3. Push it to a branch whose name starts with `claude/`. The workflow takes that shot only (a push that changes anything shared, such as the runner or the samples, takes them all), and a few minutes later commits the picture to your branch. Pull before you push again.

Or run it by hand from Actions › Shots › Run workflow, with the app version, the ids (`*` matches anything, so `tool:*-result` is every tool's finished page) and the branch.

## A shot

| Field | |
| --- | --- |
| `id` | The id pages use: lower case words joined by hyphens, such as `clipboard-history`. A tool's shots start with its feature id: `tool:compress-video` for its page with a sample file in it, `tool:compress-video-result` for when it has finished. |
| `window` | `'main'` for the main window (drawn with its window buttons and round corners), `'launcher'` for the launcher (on its dark background, with round corners), or `'screen'` for the whole screen. |
| `files` | Sample files the shot opens, by name, from `shots/samples`. |
| `needs` | Toolkits to install first: `['media']` for the video and audio tools. It is installed once a run. |
| `steps` | What to do before the picture is taken, with the helpers below. Each shot starts with the launcher hidden and the main window at Home with no tabs. |
| `crop` | A CSS selector: the picture is cut to that element, without a window frame. |
| `threshold` | How much of the picture (0 to 1) may differ from the one already kept before it counts as changed. The default, 0.004, ignores the few pixels two pictures of the same screen always differ by. |
| `allow` | What the picture may show without being refused: `'error'`, `'busy'` (a spinner or progress bar) or `'install'` (a page asking for a toolkit). |
| `order` | When to take it: lowest first. History has `1`, to come after the tools have run; Toolkits has `-1`, to come before the Media toolkit is installed. |
| `start` | Taken as the app first starts, for a picture of a first-run screen. |
| `skip` | Why it can't be taken on the runner; it is then listed in the report, and belongs in `shots/by-hand.md`. |

The types are in `scripts/shots/types.ts`.

## Helpers

Steps are given `h`, and act on whichever window was opened last (the shot's own window to begin with).

| Helper | |
| --- | --- |
| `h.openTool('compress-video', ['Harbour walk.mp4'])` | Opens a tool with sample files in it, and waits for its page. |
| `h.openSettings('launcher')` | Opens Settings at a group. |
| `h.openLink('offlane://history')` | Follows an `offlane://` link. |
| `h.openLauncher()` | Shows the launcher, empty. |
| `h.run('clipboard-history')` | Runs a command by typing its name in the launcher, choosing its row and pressing Return, or opens a tool's page; `clipboard-history` stands for `command:clipboard-history`, and a tool's id for `tool:<id>`. |
| `h.press('Not Now')` | Presses what has these words on it, or this label; an exact match first, then one that starts with them. A pattern works too: `h.press(/^Not Now$/)`. |
| `h.turn('Keep Clipboard History', true)` | Turns the switch beside these words on or off. |
| `h.type('5 km in miles')` | Types into the launcher's search field; `h.type('Tea', /^Name/)` types into the field with that label or placeholder. |
| `h.keys('Meta+K')` | Presses keys: `Enter`, `Escape`, `ArrowDown`, `Meta+K` and so on. |
| `h.waitFor('Show in Finder')`, `h.waitGone(...)` | Waits until words are shown, or gone; `{ timeout }` in milliseconds. |
| `h.scrollTo('Colour Schemes')` | Scrolls the heading or line with these words to the top of what holds it. |
| `h.shows(...)`, `h.wait(1000)` | Whether words are shown now; a plain wait, for when there are no words to wait for. |
| `h.copy({ text })`, `h.copy({ picture: 'Harbour.jpg' })` | Puts text or a sample picture on the clipboard. |

After the steps, the runner waits until the window stops changing and nothing in it is loading, then takes the picture.

## What is refused

A picture isn't kept if it shows an error, a spinner or progress bar, a first-run screen, a page asking for a toolkit, the runner's user name or home folder, or a tool that is off until a person turns it on (whose manifest has `enabledBy`; those tools are left out of the docs, and their shots aren't taken at all). Nor is one that is nearly one colour all over. The shot is then listed as failed, with why, and the run goes on.

A picture that looks the same as the one already kept is left alone, so a run changes only what visibly changed.

## Sample files

`shots/samples` holds the files the shots open, all drawn by `scripts/shots/samples.ts` from made-up scenes and documents (names are invented, addresses use example.com), so they are free to publish. To change one, change the drawing and run `node scripts/shots/samples.ts` (it needs ffmpeg and zip). The spoken clip, `Voice memo.m4a`, is made on the Mac by macOS's own voice as each run starts. `Lease 2026 (locked).pdf` opens with the password `harbour`.

## The report

Each run's summary lists the shots that failed and why. Its `shots-report` artifact has a contact sheet of every picture taken, the pictures no page shows yet, and, for every shot, a small copy of what the window showed and its text, to find out why one failed.

## Running it on a Mac of your own

```sh
npm ci
node scripts/shots/run.ts --ids calculator --report /tmp/shots-report --debug
```

It starts the installed app at `/Applications/Offlane.app` itself, so quit Offlane first, and it changes the app's settings and clipboard as the shots need.

`--minutes 30` stops starting shots after half an hour and lists the rest as not reached, so a run with a time limit still writes what it took. The pictures pages show are taken first. The workflow passes `--minutes 105`, to stop well inside its own time limit.
