# Shots taken by hand

These pictures can't be taken on GitHub's Macs: they need Apple Intelligence or a newer macOS, a permission the runner can't give, a file dialog, a drag, or arrows drawn over them. Take them on a Mac of your own, with the version of Offlane the docs describe, and add each with `scripts/shots/add.ts`, which makes the WebP, names it by its hash and lists it in `content/shots.json`:

```sh
node scripts/shots/add.ts <id> <picture.png> --frame main      # a picture of the main window's page
node scripts/shots/add.ts <id> <picture.png> --frame launcher  # a picture of the launcher's page
node scripts/shots/add.ts <id> <picture.png>                   # anything else, kept as it is
```

Before you take one:

- Use a Retina display, so the picture is at twice its size in points.
- Use a user account with nothing personal in it, or rename what shows: no names, email addresses, home folders or real files. Use the files in `shots/samples`.
- Show scroll bars only when scrolling (System Settings › Appearance), and use Dark appearance, as the runner's pictures do.
- Take the window alone, without its shadow: press ⇧⌘4, then Space, then hold ⌥ while you click the window. For `--frame`, take the window's page instead by running the app with `--remote-debugging-port=9333` and saving `Page.captureScreenshot`, as `scripts/shots/run.ts` does; `--frame` then adds the window's buttons and corners.

## tool:summarize

Needs Apple Intelligence (macOS 15.1 or later, on Apple silicon, turned on in System Settings › Apple Intelligence & Siri).

1. Open `offlane://summarize?file=<path to shots/samples/Quarterly report.pdf>`.
2. Set Engine to macOS, Length to Medium and Style to Paragraph.
3. Take the window: `tool:summarize`. Then press Summarize, wait until it finishes, and take `tool:summarize-result`.

## tool:translate

Needs macOS 15 or later, with the French language downloaded (System Settings › General › Language & Region › Translation Languages).

1. Open `offlane://translate?file=<path to shots/samples/Harbour walk.srt>`.
2. Set Engine to macOS, From to Detect Language and To to French.
3. Take `tool:translate`. Press Translate to French, wait, and take `tool:translate-result`.

## tool:transcribe

Needs macOS 26 or later for the macOS engine, with English speech downloaded the first time it asks.

1. Open `offlane://transcribe?file=<path to shots/samples/Voice memo.m4a>` (the runner makes it with `say`; on your own Mac, run `say -o "Voice memo.m4a" --file-format=m4af --data-format=aac "Reminder for Thursday. Bring the seed trays to the garden at ten."`).
2. Set Engine to macOS, Language to English, Format to Plain Text and Timestamps off.
3. Take `tool:transcribe`. Press Transcribe, wait, and take `tool:transcribe-result`.

## tool:record-audio and tool:record-screen

They need the microphone and screen recording permissions, which the runner can't give.

1. Run Record Audio from the launcher, allow the microphone, start recording and speak for about 40 seconds. Take `tool:record-audio` while it records, with the level moving. Stop, and take `tool:record-audio-result`.
2. Run Record Screen, allow screen recording, record a few seconds of the Offlane window, stop, and take `tool:record-screen-result`.

## menu-search

Needs the Accessibility permission (System Settings › Privacy & Security › Accessibility › Offlane).

1. Open TextEdit with a new document.
2. Open the launcher, run Search Menu Items, and type `bold`.
3. Take the launcher: `menu-search`, with `--frame launcher`.

## settings-privacy

Turning on usage data from a runner would send made-up events, so take it on a Mac where it is already on.

1. Open `offlane://settings/privacy`.
2. With Share Anonymous Usage Data on, run a tool once, so Recent Events lists `tool_run`.
3. Take `settings-privacy`, with `--frame main`.

## backups

Restoring a backup asks for its file in a dialog.

1. Open the launcher, run Back Up Settings, and save the backup.
2. Run Restore From Backup, and choose that file.
3. With every box ticked and If One Is Already Here at Keep What Is Here, take `backups`, with `--frame launcher`.

## launcher-held-file

1. Open the launcher, and drag `shots/samples/Harbour walk.mp4` from Finder onto it.
2. With the file held as a chip and nothing typed, take `launcher-held-file`, with `--frame launcher`.

## scripts

1. In Settings › Launcher, choose a scripts folder, and put in it a short script that prints one line, such as `tide-times.sh` with `echo "High tide 14:20"`, made executable with `chmod +x`.
2. Open the launcher, type the script's name, and run it once with Enter, so its last line shows.
3. Open the launcher again, type the name, and take `scripts`, with `--frame launcher`.

## using-a-tool

A picture with arrows drawn over it.

1. Take the page of Compress Images with three photos in it from the runner (`tool:compress-images`), or open `offlane://compress-images?file=…` with `Harbour.jpg`, `Hills at dusk.jpg` and `Desk.jpg` and take the window.
2. Draw arrows from three short labels (Files, Options, Run) to Add Files, the options bar and the Compress 3 Images button, in the accent colour, two points wide.
3. Add it as `using-a-tool`, without `--frame` if the window's frame is already in the picture.

## choose-your-toolkits

The runner is offered no toolkit, so its dialog shows Media unticked and not offered.

1. On a Mac that has never run Offlane (or a new user account), install Offlane and open it.
2. With the Media toolkit ticked in Choose Your Toolkits, take the window: `choose-your-toolkits`, with `--frame main`.

## colour-schemes and colour-schemes-editor

On the runner, the launcher's preview in Settings shows Couldn’t Finish.

1. Open `offlane://settings/launcher` and scroll to Colour Schemes, with Appearance set to Dark. Take `colour-schemes`, with `--frame main`.
2. Press Duplicate and Edit on the Offlane scheme, and scroll to Set to Edit. Take `colour-schemes-editor`, with `--frame main`.

## tool:create-archive and tool:extract-archive

A link can't open these tools with files, so they are opened from Finder.

1. Select `Hills at dusk.jpg`, `Harbour.jpg`, `Desk.jpg` and `Meeting notes.txt` in Finder, and drop them on Create Archive in Offlane's sidebar. Take `tool:create-archive`, with `--frame main`.
2. Drop `Holiday photos.zip` on Extract Archive. Take `tool:extract-archive`, with `--frame main`.

## tool:images-to-pdf

On the runner its pages stay blank.

1. Open `offlane://images-to-pdf?file=…` with `Hills at dusk.jpg`, `Harbour.jpg` and `Desk.jpg`, and wait for the three pages to show the pictures.
2. Take `tool:images-to-pdf`, with `--frame main`.
