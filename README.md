# TutStudio

A lightweight desktop editor for writing **step-by-step tutorials** with screenshots.
Structure the tutorial as *parts → sections → steps → summary*, save it as a project
file, and export **one self-contained HTML page** that works offline and looks good
on any screen.

**[English](README.md) | [简体中文](README.zh-CN.md)**

![TutStudio editor](screenshots/editor-en.png)

## Why

Writing a hardware or software tutorial usually ends up as a pile of screenshots in a
document, and the layout breaks every time you paste something. TutStudio fixes the
structure — parts, sections, steps, callouts — so you write the content and let the
layout take care of itself.

## Features

**Structuring the tutorial**

- **Four block types** — *Part* (chapter), *Section* (topic), *Step* (one action) and *Summary*
- **Automatic numbering** — parts get `第 1 部分` / roman numerals, sections `1.2`, steps `01`, summaries `Σ`
- **Levels hide themselves on export** — if a tutorial has only one part, the part heading
  is not printed; same for a single section. Each level can also be forced *show* / *hide*
  from the export dialog
- **Everything reorderable** — move blocks up/down, duplicate, delete; drag-free, works with the keyboard

**Writing the content**

- **Rich text** — bold / italic / underline, headings, lists, quotes, code blocks, links, dividers
- **Paste screenshots** — `Ctrl+V` or drop a file; images are resized and embedded automatically
- **Tables** — pick rows / columns and whether the first row is a header; `Tab` jumps between cells
- **Formulas** — inline `\(E=mc^2\)` or display blocks, rendered with a bundled offline KaTeX,
  fonts inlined into the export. Double-click a formula to edit it again
- **Charts** — bar / line / pie / donut drawn as plain SVG, no library, no network.
  Type the data as `label, value` lines and watch the preview update
- **Callouts** — tip / note / warning boxes attached to any block
- **Document metadata** — title, one-line summary, author, version, date, cover image

**Exporting**

- **Single HTML file** — styles, images and KaTeX fonts inlined; offline, printable, responsive
- **Watermark switch** — keep the small `Made with TutStudio` footer line, or turn it off
- **Page background** — none, a solid colour, or your own background image (compressed, embedded);
  the article sits on a translucent card so it stays readable over a photo
- **Table of contents switch** — the side TOC follows the same level rules as the headings

**The app itself**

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

`.tutproj` is plain JSON:

```json
{
  "v": 2,
  "title": "Blink your first LED with Arduino",
  "subtitle": "From zero to a glowing LED in fifteen minutes.",
  "author": "you",
  "version": "1.1",
  "date": "2026-12-04",
  "cover": "data:image/jpeg;base64,...",
  "nodes": [
    { "id": "n1", "type": "part",    "title": "Getting ready" },
    { "id": "n2", "type": "section", "title": "Meet the parts" },
    { "id": "n3", "type": "step",    "title": "Look at what is in the box",
      "html": "<p>You only need a few things…</p>",
      "images": [],
      "tip": { "kind": "warn", "text": "Disconnect the USB cable first." } },
    { "id": "n4", "type": "summary", "title": "Summary",
      "html": "<p>You just went from a pile of parts to a glowing LED.</p>" }
  ]
}
```

Formulas are stored as `<span class="math-node" data-tex="…">` and charts as
`<div class="chart-node" data-chart="{…}">` inside `html`, so the source stays readable
and the export can re-render both. Images are base64 data URLs — that is why a project
with screenshots can look large, and why it stays portable.

Version 1 projects (`nodes` with only `step` / `section`) still open; the editor upgrades
them on load.

## Where data lives

`%APPDATA%\TutStudio\` holds `config.json` (last folder, UI language, settings),
`draft.json` (the autosave draft) and `app.log` (startup and error log, rotated at 512 KB).
Nothing is sent anywhere; the app is fully offline.

## License

MIT — see [LICENSE](LICENSE).
