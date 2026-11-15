# TutStudio

A lightweight desktop editor for writing **step-by-step tutorials** with screenshots,
saving them as project files, and exporting **one self-contained HTML page** you can
open offline or send to anyone.

**[English](README.md) | [简体中文](README.zh-CN.md)**

![TutStudio editor](screenshots/editor-en.png)

## Why

Writing a hardware or software tutorial usually ends up as a pile of screenshots in a
document, with layout breaking every time you paste something. TutStudio keeps the
structure — steps, sections, callouts — so you write the content and the layout takes
care of itself.

## Features

- **Structured outline** — steps and section headings, drag to reorder, duplicate or delete
- **Rich text body** — bold / italic / underline, headings, lists, quotes, code blocks, links, dividers
- **Screenshots made easy** — paste with `Ctrl+V` or drop a file; images are resized and embedded automatically
- **Callouts** — Tip / Note / Warning boxes attached to any step
- **Document metadata** — title, one-line summary, author, version, date, cover image
- **Save projects** — a `.tutproj` file holds the whole tutorial, images included, so one file moves anywhere
- **Export HTML** — a single `.html` with styles and images inlined: works offline, prints nicely, adapts to narrow screens, supports dark mode
- **Autosave draft** — close the app by accident and your work comes back
- **Chinese / English UI** — switch from the top bar, the choice is remembered, and the exported HTML follows it
- **Live preview** — the preview renders with the exact same code as the export

![Exported page](screenshots/export-en.png)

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

The output lands in `dist/TutStudio.exe` (about 12 MB, `--onefile`, no console window).

## Project layout

```
main.py            window, js_api, file I/O, dialogs, autosave
render.py          the exported HTML template + sanitizer
ui/index.html      editor markup
ui/styles.css      editor styling
ui/i18n.js         Chinese / English strings
ui/app.js          editor logic
build.py           one-command PyInstaller build
make_sample.py     generates the bundled sample project
test_api.py        backend self-test (prints ALL PASS)
screenshots/       images used by this README
```

## File format

`.tutproj` is plain JSON:

```json
{
  "title": "Blink your first LED with Arduino",
  "subtitle": "From zero to a glowing LED in fifteen minutes.",
  "author": "you",
  "version": "1.0",
  "date": "2026-11-15",
  "cover": "data:image/jpeg;base64,...",
  "nodes": [
    { "type": "section", "title": "Getting the parts ready" },
    { "type": "step", "title": "Meet the components",
      "html": "<p>You only need a few things…</p>",
      "tip": { "kind": "warn", "text": "Disconnect the USB cable first." } }
  ]
}
```

Images are stored as base64 data URLs, which is why a project with screenshots can look
large — and why it stays portable.

## Where data lives

`%APPDATA%\TutStudio\` holds `config.json` (last folder, UI language), `draft.json`
(the autosave draft) and `app.log` (startup and error log, rotated at 512 KB).
Nothing is sent anywhere; the app is fully offline.

## License

MIT — see [LICENSE](LICENSE).
