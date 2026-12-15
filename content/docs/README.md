# Writing the Offlane manual

This is the house style for the pages in this folder, for whoever writes the next one. Read it before you start, and read a finished page beside it: [Quickstart](<(start)/quickstart.mdx>), [The Launcher](<(launcher)/launcher.mdx>), [Clipboard History](<(launcher)/clipboard-history.mdx>), [Compress Video](<(tools)/(video)/compress-video.mdx>) for a tool that needs a toolkit, and [Redact PDF](<(tools)/(pdf)/redact-pdf.mdx>) for a tool with an editor of its own. [Page Blocks](<(help)/page-blocks.mdx>) shows every block as a reader sees it.

This file is for authors. Only `.mdx` files in this folder are pages, so it is never part of the manual.

## Where facts come from

Every claim on a page comes from the app's code, or from `content/features.json`. Not from commit messages, READMEs, comments about what is coming, or what a feature of this kind usually does. If a comment and the code disagree, the code is right. If you can't find something in the code, leave it out.

Read the code at the release the docs describe. `content/features.json` says which: its `app` and `core` fields. Clone both beside this repository, at their tags:

```sh
git clone --depth 1 --branch v1.11.0 https://github.com/vkhq/offlane-app ../offlane-app
git clone --depth 1 --branch v1.47.0 https://github.com/vkhq/offlane-core ../offlane-core
```

Where to look:

| What you need | Where it is |
| --- | --- |
| A tool's name, description and the files it takes | core `tools/<kind>/<id>/manifest.ts` |
| Its options, their labels and where they start | core `tools/<kind>/<id>/options.ts`, and `tools/options.ts` for the shared ones |
| What it does to a file, its output's name, and its messages | core `tools/<kind>/<id>/handler.ts`, and for PDFs `src/pdf/worker/` |
| A size to fit under, for any tool that has one | core `shared/targetSize.ts` |
| Its page as drawn, and its button's word | app `src/tools/<kind>/<id>/page.tsx`, or `Screen.tsx` for a tool with an editor |
| How a button counts files, and what a run says when done | core `shared/verbs.ts` |
| Adding files, and the result cards | app `src/renderer/toolkit/DropZone.tsx`, `ResultCard.tsx`, `JobList.tsx` |
| Where results are saved, and how names are kept apart | core `src/tools/queue.ts`, `src/tools/output.ts`, `src/tools/outputFolder.ts` |
| Toolkits, and the first start | app `src/renderer/components/Toolkits.tsx`, `AppShell.tsx`, `src/renderer/usage/` |
| The launcher's commands and their titles | core `shared/launcher/commands.ts` |
| What the launcher's commands do, and their messages | core `src/launcher/features/` |
| The launcher's window, sections and keys | app `src/renderer/launcher/LauncherApp.tsx`, `keys.ts` |
| Settings as drawn | app `src/renderer/components/SettingsModal.tsx`, `LauncherSettings.tsx`, `LauncherPanel.tsx`, `LauncherChoices.tsx` |
| The menu bar icon's menu | app `src/main/launcher/screen/trayMenu.ts` |

Things worth knowing as you read:

- The words on screen are written in the code itself, not in a separate list, so search for them as they appear. They use curly quotes and apostrophes (’) and a single ellipsis character (…).
- Some messages end with a full stop and some don't. Copy them exactly.
- A message with a number or a name in it is built from parts. Quote it with an example value, or quote its first sentence where the rest varies.
- A label in a settings row and the label a screen reader hears are often written differently. Use the one that is seen.
- A step that only happens when something is true (a build offered for this Mac, a file that is signed) is written as "If …", never as if it always happens.

## A page's shape

Pages are `content/docs/(group)/<name>.mdx`. The brackets keep the group out of the address, so the page is `/docs/<name>`. A tool's page is in its kind's folder, `content/docs/(tools)/(video)/<id>.mdx`, and is named by the tool's id. The groups and their order are in `lib/docs/groups.ts`; the order of pages in a group is its `meta.json`, which skips a name that has no page yet.

A feature page has these parts, in this order, leaving out any that has nothing to say:

1. **Frontmatter.**
   ```yaml
   title: Clipboard History
   description: Find anything you copied in the last days and paste it again.
   covers: [command:clipboard-history, command:paste-plain-text]
   since: 1.0.0
   ```
   `description` is one sentence saying what it does for the reader. `covers` lists every feature id the page documents; it must be there, even as `[]`. Each feature is on one page only. Use `since` only if a tag or release proves it. Never set `checked`: the person who follows the page in the app does that. A page that isn't finished has `draft: true`, which keeps it out of the published manual.
2. `<OpenInOffline id="..." />` and `<Needs ... />`, with only what the code asks for.
3. The main `<Shot>`.
4. `## Open it`: every way in, shortest first. For a tool, where this would only repeat Using a Tool, link there instead.
5. What you can do: a `##` section for each task, named for the task ("Paste several things in order"), with `<Steps>` where the order matters. A further `<Shot>` only where words alone won't do.
6. `## Keys`: a table, only if there are three or more.
7. `## Options` for a tool, with `<Options tool="..." />`, then a sentence for each option whose name doesn't say what it does. Don't retype the table. `## Settings` for anything else.
8. `## Good to know`: limits, formats, what happens to the original file, where the result goes.
9. `## If something goes wrong`: each message as a `###` heading, in the app's exact words, with the fix under it. Only messages the code really shows. A symptom with no message ("The hotkey does nothing") is fine as a heading too.
10. `## See also`: two to four links to other pages.

A page that isn't about one feature, such as Quickstart, keeps the same spirit: tasks in the order a reader meets them, with steps where order matters.

**Length.** 200 to 500 words for a tool, and 150 for a simple one. 400 to 1,200 for a bigger feature. Short is better than padded.

## Style

- Write to "you", in plain, short sentences. British spelling.
- Words that are on the screen are copied exactly, capitals and all, and set in bold: click **Compress**.
- No selling. Never "simply", "just", "easily", "powerful" or "seamless".
- No dash as a pause. Use a full stop, a comma or a colon.
- Don't explain how it is built: no library names, processes or file formats the reader never meets.
- If something deletes, moves or replaces a file, or can't be undone, say so before the step that does it, in a `<Warning>` if it matters.
- Keys as `<Keys>⌘K</Keys>`. Settings paths as Settings › Launcher.
- Headings in sentence case. A page's title in the app's own capitals.
- Readers have never used Offlane. Say what a word of ours means the first time a page uses it: a toolkit is a set of programs some tools need, downloaded separately; a recipe is a few saved steps you run on any file; a tweak is a small change to how your Mac behaves, turned on in Settings › Tweaks.
- Never name or compare with another app of the same kind. Describe what Offlane does.
- What a tool does to people's files must be exact. Redact PDF's page is the model: what is removed, what is left, and how it is checked, as the code does it.

## Blocks

Every page can use these without importing them.

| Block | What it is for |
| --- | --- |
| `<Shot id alt caption?>` | A screenshot. `alt` says what is in it. |
| `<Keys>⌘K</Keys>` | A key or keys to press. |
| `<OpenInOffline id="tool:compress-video" />` | A button that opens a tool or command in Offlane, shown on a Mac only. |
| `<Needs macos? toolkit? permission? />` | What a feature needs, as one line: `toolkit="media"`, `permission="accessibility"`. |
| `<Options tool="compress-video" />` | A tool's options as a table, made from `content/features.json`. `<Option name="quality">…</Option>` inside it adds a sentence to a row. |
| `<Feature id="...">…</Feature>` | Marks a section as the place a feature is described, when the page covers several. |
| `<Note>`, `<Warning>` | Something worth knowing; something to know before going on. |
| `<Steps>` with `<Step title?>` | Things to do in order. |

## Screenshots

Screenshots are taken from the real app and kept in `content/shots.json` and `public/shots/`. Authors don't edit those. Put a `<Shot>` where a picture belongs; one that hasn't been taken yet shows as a placeholder in drafts and previews, and as nothing in the published manual.

Ids in use: `main-window`, `choose-your-toolkits`, `launcher`, `launcher-search`, `launcher-actions`, `clipboard-history`, `calculator`, `file-search`, `snippets`, `quicklinks`, `settings-launcher`, `settings-tweaks`, `settings-toolkits`, `history`, `recipes`. A tool's page uses the tool's id, such as `tool:compress-video`, for its page with a sample file open, and `tool:compress-video-result` for when it has finished. For a new id, name it after what it shows, and say exactly what it must show to whoever takes the screenshots.

## Links

Link to other pages by their address, `/docs/<name>`, or to a section, `/docs/<name>#<heading>`. Use `/docs/go/<feature id>` to lead to whichever page covers a feature. Nothing in the docs links to `/api`.

The check refuses a link to a page that doesn't exist yet. For a page still being written, write the words without a link and put a note straight after them, with no space before it:

```mdx
More on toolkits{/* link: /docs/toolkits */}.
```

These are turned into links once the page is there.

## Checks

Before you push:

```sh
npm run docs:check     # every feature on a page, every link and picture
npm run docs:spell     # British spelling
npm run lint
npx tsc --noEmit
npm test
npm run build
```

`docs:check` lists features no page covers and pictures not yet taken as warnings; the checks on GitHub run it with `--strict`, which makes them errors. A feature whose page is still to be written is listed in `content/page-coming.json`; take it out when its page is added. A picture no page shows is always a warning, and everything else is always an error. Once a page has been followed in the app, run `npm run docs:reviewed -- <id>` for each feature it covers, or `npm run docs:reviewed -- --page <name>`.

`docs:spell` checks the spelling of every page, and of the home page's words in `app/page.tsx` and `app/home.ts`, against a British English dictionary with -ise endings, so "color", "center" and "organize" are mistakes. It reads a page's title and description, its text, and the `alt`, `caption` and `title` of its blocks. It leaves out code, addresses, file names, ids, `<Keys>` and every other attribute. Each word it doesn't know is listed with its file, line and column, and the check fails.

Correct a real mistake. If the word is one of ours (a name in Offlane, a macOS term, a file format, something people type in the launcher), or one the app writes another way, such as **Organize PDF**, add it to `content/words.txt`: one word to a line, in its place in the order, ignoring capitals. Write it in small letters if it may also start a sentence or be written in capitals; write it with its capitals if it is right only so, which keeps **Organize** from allowing "organize" in our own sentences. Words quoted from the app stay as the app has them. The check says if the list is out of order.

A name the list shouldn't hold, such as another maker's app that the app itself names, is marked where it is instead: `{/* name */}` straight before it leaves that one word out.

Then look at the page in a browser at 1280, 768 and 375 pixels wide, light and dark. Nothing should scroll sideways. Keep those pictures out of the repository.

Before you finish, go back over the page against the code, claim by claim: each label, starting value, key, number, limit and message.
