# Screenshots

The pictures in the manual are taken by a script, from the released app, on one of GitHub's Macs. Each picture has a recipe here: a small file that says which window to take and what to do in the app first. This page says how to add one.

## Add a picture

1. Name it after what it shows, as the page names it: `<Shot id="history" … />`. A tool's page uses `tool:<tool id>` for the tool with a sample file in it, and `tool:<tool id>-result` once it has finished.
2. Write `shots/<id>.ts` (with the colon made a dash, as `tool-compress-video.ts`, where the id has one):

   ```ts
   import type { Shot } from './types';

   // History, with the runs of a few tools listed.
   export default {
     id: 'history',
     window: 'main',
     async steps({ openHistory, waitFor }) {
       await openHistory();
       await waitFor('History');
     },
   } satisfies Shot;
   ```

3. Push it to a `claude/*` branch. The **Screenshots** workflow runs, takes the pictures whose recipes are there, and commits the ones that changed back to the branch as `public/shots/<id>.<hash>.webp`, with their sizes in `content/shots.json`. Its summary shows each picture, and lists any that failed with the reason.

To take some pictures again without changing a recipe, run the workflow by hand (Actions, Screenshots, Run workflow) with their ids, the branch, and if need be the app version.

While you work on a few shots, list their ids in `shots/only.txt`, one a line: a push then takes only those. Empty or missing, a push takes them all, so delete it before the last run.

## A recipe

A recipe's default export is a `Shot`, or a list of them made from one recipe: [tools.ts](tools.ts) makes a page and a result picture for every plain tool from one recipe, and [snippets-and-quicklinks.ts](snippets-and-quicklinks.ts) four pictures that share their steps. A tool with an editor of its own has a recipe of its own, such as [tool-redact-pdf.ts](tool-redact-pdf.ts), and is named in `OWN_RECIPE` in tools.ts so it isn't taken twice. A recipe imports only types from another file (`import type`), since Node loads recipes as they are. The types are in [types.ts](types.ts).

| Field | What it is |
| --- | --- |
| `id` | The picture's id, as pages name it. |
| `window` | `'main'` for the main window, drawn with its window buttons and rounded corners; `'launcher'` for the launcher, on its dark backing; `'screen'` for the whole screen. |
| `files` | Sample files the steps use, by their names in `shots/samples`. |
| `steps` | What to do in the app before the picture is taken. |
| `crop` | A CSS selector, to take that one element instead of the window. |
| `threshold` | The share of pixels that may differ from the picture already kept before it is replaced; 0.003 if left out. Two pictures of the same screen always differ by a few pixels. |
| `allow` | Words that would otherwise mark the picture as showing an error, but belong in it. |
| `wide` | Taken with the main window 1360 × 800 points, and put back after: for a PDF tool, whose panel of settings then stands beside the page rather than over it. |
| `needs` | Toolkits the shot needs, such as `['media']`. The runner installs the Media toolkit once, after the first start's pictures and before the rest, since the app draws its small pictures of files with it too (see below), and the Documents toolkit once, from Settings › Toolkits, before the first shot that needs it. |
| `firstStart` | Taken while the screens of a first start show, before the runner gets past them. |
| `last` | Taken after all the others, for a picture of what they did, such as History. |

## What the steps are given

| Helper | What it does |
| --- | --- |
| `openTool(id, files?)` | Opens a tool in a new tab, with these sample files added. |
| `runTool()` | Runs the tool on the page, as ⌘↵ does, and waits until its results show. |
| `openSettings(group?)` | Opens Settings on a group, such as `'launcher'` or `'toolkits'`. |
| `openHistory()`, `openHome()` | Opens History, or Home. |
| `openFromHome(id)` | Opens a tool by pressing its tile on Home, for one a link doesn't open with its files. |
| `openLauncher()` | Opens the launcher from the menu bar, with nothing typed. |
| `run(itemId)` | Runs one of the launcher's items, as `offlane://run/<id>` does. |
| `pick(label, choice)` | Sets one of a tool's options: presses the option with this label in its options bar, then the choice in its list, such as `pick('Rotate', '90° Right')`. |
| `answerOpenDialog(name)` | Answers an Open dialog the app shows with a sample file, as a person would: Go to Folder, its path, and Open. |
| `press(words)` | Presses the button, link or row with these words on it, or this label. |
| `type(text)` | Types into the launcher's search field. |
| `fill(selector, text)` | Types into the field a CSS selector finds, such as `'[data-field="name"]'` in a launcher form. |
| `key(keys)` | Presses keys in the window, such as `'Meta+K'`. |
| `waitFor(words)`, `waitForGone(words)` | Waits until the words show, or are gone. |
| `pause(ms)` | Waits, for an animation to end. |
| `copy(text)`, `copyPicture(name)` | Puts text, or a sample picture, on the clipboard. |
| `drop(names, selector?)` | Drops sample files or folders on the window, as dragging them from Finder would, with their real paths. |
| `choose(selector, names)` | Gives a file input these sample files, as its Open dialog would. |
| `drag(from, to)` | Drags with the mouse from one point to another, for drawing a box or moving a page. |
| `sample(name)` | The full path of a sample file. |
| `page` | The window's page itself, for anything else. |
| `main` | The main window's page, where Settings opens, even in a launcher shot. |

Before each picture the runner closes every tab but Home and hides the launcher, so a recipe starts from the same place. The app is started once for the whole run, with less motion asked for, so that nothing is caught half-way through an animation.

## The Media toolkit

The runner installs it from Settings › Toolkits, as a person would, trying once. If that fails, as it does while the site the app downloads its Mac build of FFmpeg from doesn't answer, [toolkit.mjs](../scripts/shots/toolkit.mjs) installs FFmpeg with Homebrew (`ffmpeg-full`, whose subtitle renderer Burn In Subtitles needs) and lays it out as the app's installer would, with the camera RAW reader the app pins, after the same checks the installer makes; then it starts the app again. Once the download works again, the first way succeeds and the second is never reached.

## Sample files

The files the tools are opened with are in [samples](samples), all made by us and free to publish: drawn pictures (hills at dusk, a harbour, a desk, a mug), a video of the harbour with a tune, two shorter clips, one of them again as a ProRes `.mov`, the tune alone, PDFs of an invoice, a lease, a report with charts and photos, a twelve-page handbook and a bank statement locked with the password `harbour`, subtitles for the harbour video, meeting notes, a guide to the harbour in Markdown, a ferry timetable as CSV and a zip of photos. Every name, address and number in them is made up.

The photos, videos and report weigh what real ones do, so that compressing, resizing or converting them shows what it would on a person's files: the photos are twelve megapixels with a fine grain, 4 MB or so, the videos full HD at a camera's bitrate, and the report has two of the photos in it. They pass the size kept in git, so they are listed in [samples/.gitignore](samples/.gitignore), and the workflow makes them on Linux before each run and hands them to the Mac. They are made by scripts, which give the same files each time:

```sh
node scripts/shots/samples.mjs         # the pictures, subtitles and notes
python3 scripts/shots/samples-pdf.py   # the PDFs (needs reportlab)
sh scripts/shots/samples-media.sh      # the video, music and zip (needs ffmpeg and zip)
```

On the Mac the runner copies them to Documents and opens them from there, as a person would, and makes the rest: four HEIC photos, a folder of earlier invoices for finding files, and a spoken clip in macOS's own voice; once the Media toolkit is there, a talk made from that clip, for Cut by Words and Cut Silences. Clipboard History, snippets and a quicklink are put in through the app itself, by the recipes that show them.

## What is never kept

A picture is refused, and the shot listed as failed, if it shows an error, a spinner, an empty page, a screen of a first start, the name of the Mac's user, their home folder or the folder the runner works in, or a tool that is off until a person turns it on. Only the words a person would see are checked, and they are read before and after the picture is taken, so the two match. A shot that fails is tried twice, then listed in the run's summary with the reason; the run goes on to the next.

The run's report, a contact sheet of every picture it took, and, for each failed try, a picture of both windows and the words they showed, are kept with the run as its `report` artifact for two weeks.

## Pictures taken by hand

A few tools need a newer macOS than GitHub's Macs have. [by-hand.md](by-hand.md) says how to take their pictures, and `node scripts/shots/add.mjs <id> <picture.png>` adds one as the runner would.
