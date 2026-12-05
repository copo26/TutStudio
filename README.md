# TutStudio

A lightweight desktop editor for writing **step-by-step tutorials** with screenshots.
Structure the tutorial as *chapter → part → step → summary*, save it as a project file,
and export **one self-contained HTML page** that works offline and looks good on any screen.

**[English](README.md) | [简体中文](README.zh-CN.md)**

![TutStudio editor](screenshots/editor-en.png)

## Why

Writing a hardware or software tutorial usually ends up as a pile of screenshots in a
document, and the layout breaks every time you paste something. TutStudio fixes the
structure — chapters, parts, steps — so you write the content and let the
layout take care of itself.

## Features

**Structuring the tutorial**

- **Three block types, strict nesting** — *chapter* (大纲) > *part* > *step*. A step always
  lives inside a part, and a part always inside a chapter; if something would land one level
  off, a blank level is filled in automatically
- **A summary is just a step** — click the `Σ` at the end of a sidebar row and that step
  becomes the closing summary; click again to turn it back. No separate summary block
- **Automatic numbering** — chapters get「第 1 章」/ `Chapter 1`, parts `1.1`, steps `01`,
  summaries `Σ` (a summary never consumes a step number)
- **Collapsible outline** — chapters and parts fold their contents in the sidebar;
  the arrow at the top of the panel folds or expands everything at once
- **Heading levels hide themselves on export** — the chapter level is skipped when the
  tutorial has only one chapter, the part level when there is only one part.
  The export dialog has a single switch: *Auto* or *Always show*
- **Block actions live in the sidebar** — `×` deletes a block (a part or chapter takes its
  contents with it), drag to reorder within a level, `Alt`+`↑`/`↓` to move,
  `Ctrl+D` to duplicate, `Delete` to delete

**Writing the content**

- **Rich text** — bold / italic / underline, headings, lists, quotes, code blocks, links, dividers
- **Paste screenshots** — `Ctrl+V` or drop a file; images are resized and embedded automatically
- **Tables** — pick rows / columns and whether the first row is a header; `Tab` jumps between cells
- **Formulas** — inline `\(E=mc^2\)` or display blocks, rendered with a bundled offline KaTeX,
  fonts inlined into the export. Double-click a formula to edit it again
- **Charts** — bar / line / pie / donut drawn as plain SVG, no library, no network.
  Type the data as `label, value` lines and watch the preview update
- **Document metadata** — title, one-line summary, author, version, date, cover image

**Exporting**

- **Single HTML file** — styles, images and KaTeX fonts inlined; offline, printable, responsive
- **Watermark switch** — keep the small `Made with TutStudio` footer line, or turn it off
- **Page background** — none, a solid colour, or your own background image (compressed, embedded);
  the article sits on a translucent card so it stays readable over a photo
- **Table of contents switch** — the side TOC follows the same level rules as the headings

**The app itself**

- **A new tutorial starts with a skeleton** — one chapter and one part are already there,
  add steps straight away
- **First launch asks for the language** — Chinese or English, remembered afterwards and
  changeable in Settings
- **Enter confirms deletions** — the delete / clear dialog takes `Enter`, `Esc` cancels;
  when a tutorial has only one chapter (or one part), deleting it just clears it to blank
  instead of removing the structure
- **Settings panel** (gear icon) — UI language (Chinese / English) and theme
  (light / dark / follow system), remembered between launches
- **Dark mode everywhere** — the editor and the exported page both adapt
- **Save projects** — a `.tutproj` file holds the whole tutorial, images included, so one file moves anywhere
- **Autosave draft** — close the app by accident and your work comes back
- **Live preview** — the preview renders with the exact same code as the export

![Exported page](screenshots/exported-page.png)

| Settings | Export options |
| --- | --- |
| ![Settings panel](screenshots/settings.png) | ![Export dialog](screenshots/export-options.png) |

The first launch asks for the language:

![First launch language picker](screenshots/first-run.png)

## Download

Grab `TutStudio.exe` from the [Releases](../../releases) page. It is a single portable
file — no installer, no admin rights.

Windows 10/11 ships with the Edge WebView2 runtime that TutStudio draws its UI in.
If the window stays blank on an older machine, install
[WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) once.

## Run from source

```bash
pip install pywebview pillow
python main.py
```

## Build the executable

```bash
pip install pyinstaller
python build.py
```

The output lands in `dist/TutStudio.exe` (about 13 MB, `--onefile`, no console window).

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Ctrl+S` | Save project |
| `Ctrl+Shift+S` | Save as |
| `Ctrl+O` | Open project |
| `Ctrl+N` | New tutorial |
| `Ctrl+E` | Export dialog |
| `Ctrl+,` | Settings |
| `Ctrl+V` | Paste text or a screenshot into the body |
| `Alt`+`↑` / `Alt`+`↓` | Move the current block up / down, within its own level |
| `Ctrl+D` | Duplicate the current block (a part or chapter comes with its contents) |
| `Delete` | Delete the current block |

## Project layout

```
main.py              window, js_api, file I/O, dialogs, autosave
render.py            exported HTML template, level rules, sanitizer, KaTeX inlining
ui/index.html        editor markup
ui/styles.css        editor styling (theming via CSS variables)
ui/i18n.js           Chinese / English strings
ui/chart.js          offline SVG chart renderer (bar / line / pie / donut)
ui/app.js            editor logic
ui/vendor/katex/     bundled KaTeX (formula rendering, works offline)
assets/              app icon and the sample tutorial's photos
examples/            sample project + exported pages (Chinese and English)
build.py             one-command PyInstaller build
make_sample.py       regenerates the bundled sample project
test_api.py          backend self-test (prints ALL PASS)
screenshots/         images used by this README
```

## File format

`.tutproj` is plain JSON. Version 3 looks like this:

```json
{
  "v": 3,
  "title": "Blink your first LED with Arduino",
  "subtitle": "From zero to a glowing LED in fifteen minutes.",
  "author": "you",
  "version": "1.2",
  "date": "2026-12-04",
  "cover": "data:image/jpeg;base64,...",
  "nodes": [
    { "id": "n1", "type": "outline", "title": "Getting ready" },
    { "id": "n2", "type": "part",    "title": "Meet the parts" },
    { "id": "n3", "type": "step",    "title": "Look at what is in the box",
      "html": "<p>You only need a few things…</p>",
      "images": [],
      "tip": { "kind": "warn", "text": "Disconnect the USB cable first." },
      "summary": false },
    { "id": "n4", "type": "step",    "title": "Summary",
      "html": "<p>You just went from a pile of parts to a glowing LED.</p>",
      "summary": true }
  ]
}
```

`type` is one of `outline` / `part` / `step`; `summary: true` marks a step as a summary.
The nesting is positional: everything after an `outline` belongs to it until the next
`outline`, and everything after a `part` belongs to that part until the next `part` or
`outline`.

Formulas are stored as `<span class="math-node" data-tex="…">` and charts as
`<div class="chart-node" data-chart="{…}">` inside `html`, so the source stays readable
and the export can re-render both. Images are base64 data URLs — that is why a project
with screenshots can look large, and why it stays portable.

Older projects still open: version 1 (`step` / `section`) and version 2
(`part` / `section` / `step` / `summary`) are migrated on load — `section` becomes
`outline`, and `summary` becomes a summary step.

## Where data lives

`%APPDATA%\TutStudio\` holds `config.json` (last folder, UI language, settings),
`draft.json` (the autosave draft) and `app.log` (startup and error log, rotated at 512 KB).
Nothing is sent anywhere; the app is fully offline.

## License

MIT — see [LICENSE](LICENSE).
