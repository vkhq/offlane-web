# Screenshots taken by hand

The Macs GitHub lends run an older macOS without Apple Intelligence, so three tools can't work there: Summarize needs macOS 26 with Apple Intelligence on, Transcribe needs macOS 26, and Translate needs macOS 26.4. Their pictures are taken by hand, in the same way as the script takes the others. This page says how.

## Before you start

- A Mac with macOS 26.4 or later, Apple Intelligence turned on (System Settings, Apple Intelligence & Siri), and the language for Translate downloaded (System Settings, General, Language & Region, Translation Languages: French).
- Offlane at the version in `content/features.json` (its `app` field), installed fresh, with the Media toolkit installed (Settings, Toolkits).
- The system in Light appearance, scroll bars set to show when scrolling (System Settings, Appearance), and the window at its usual size, 1024 × 679 points.
- In the sidebar, **Pinned** and **Recents** folded, so a picture shows nothing of your own.
- The sample files from `shots/samples` copied to your Documents folder, with the large ones git doesn't keep made first (see [Sample files](README.md#sample-files)). Make the spoken clip with Terminal, from that folder:

  ```sh
  say -o "Voice memo.m4a" --data-format=aac "Hello, it’s me. A quick note before I forget. The ferry leaves at ten past nine tomorrow, so let’s meet by the harbour office at quarter to. Bring a coat: it’s meant to be windy on the water. I’ll pick up the tickets on the way. See you then."
  ```

## Taking a picture

Take each picture of the window alone: press ⇧⌘4, then Space, then hold ⌥ and click the window, which leaves out its shadow. That gives a PNG at twice the window's size on a Retina screen. Convert it to WebP and add it as the script would:

```sh
node scripts/shots/add.mjs <id> <the picture.png>
```

This names it `public/shots/<id>.<hash>.webp` (the colon in an id made a dash), removes the picture it replaces, and lists it in `content/shots.json`, with its size in points and the app's version.

## The pictures

### tool:summarize

1. Open `offlane://summarize?file=<the path of Quarterly report.pdf>` (in Terminal: `open "offlane://summarize?file=$HOME/Documents/Quarterly%20report.pdf"`).
2. Wait for the report to show, with the options bar under it: **Engine** macOS, **Length** Medium, **Style** Paragraph, above the **Summarize** button.
3. Take the picture.

### tool:summarize-result

1. As for `tool:summarize`, then press ⌘↵.
2. Wait until the summary shows in full, with nothing still at work.
3. Take the picture.

### tool:transcribe

1. Open `offlane://transcribe?file=<the path of Voice memo.m4a>`.
2. Wait for the recording to show, with the options bar: **Engine** macOS, **Language** English, **Format** Plain Text, **Timestamps** off, above the **Transcribe** button.
3. Take the picture.

### tool:transcribe-result

1. As for `tool:transcribe`, then press ⌘↵.
2. Wait until the words of the clip show, with nothing still at work.
3. Take the picture.

### tool:translate

1. Open `offlane://translate?file=<the path of Lease 2026.pdf>`.
2. In the options bar, set **To** to French. Leave **From** at Detect Language.
3. Take the picture, with the **Translate to French** button in view.

### tool:translate-result

1. As for `tool:translate`, then press ⌘↵.
2. Wait until the result card shows, with the original and the translation side by side.
3. Take the picture.
