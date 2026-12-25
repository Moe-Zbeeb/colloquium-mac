# Colloquium Mac

A macOS editor for research talks. Choose a layout, click to edit the slide, then present full screen or share a self-contained HTML file. It runs locally with AppKit and WebKit.

[Download for Apple silicon](https://github.com/Moe-Zbeeb/colloquium-mac/releases/latest) · [Build from source](#build-from-source) · [Example document](Examples/Commute.colloquium)

![The editor showing an equation, three variable definitions and a slide navigator](Docs/editor.png)

## Getting started

The prebuilt app requires an Apple silicon Mac running macOS 14 or later. Unzip the release and move **Colloquium Mac.app** to your Applications folder. The download is ad-hoc signed and has no Apple notarization. macOS may block it. You can build it locally from the source below.

1. Open the example or press **⌘N** for a new presentation. Click the title, subtitle, name or email on the cover to edit it.
2. Select **Add slide** and search for a layout. Try *Equation*, *Code example*, *Two figures* or *Project timeline*.
3. Click a field to edit it. Drop a picture on a figure slot or click the slot to choose a file. Select **Notes** to write a private reminder.
4. Press **⌘S** to save your editable document. Use **Play** to start at the current slide or **From start** to begin at the cover.

The cover and final slide stay in place and share contact details. The other 67 layouts support duplication and reordering. The app opens one deck at a time.

## Files and sharing

| Format | What it contains |
| --- | --- |
| **.colloquium** | Editable slides, figures, source links and speaker notes. Save this for future changes. |
| **HTML** | A standalone browser presentation with embedded fonts, images, navigation and reveals. |
| **PDF** | One 16∶9 page per slide with reveals completed and links preserved. |
| **Source ZIP** | Markdown, CSS and assets for the [Colloquium CLI](https://github.com/natolambert/colloquium). See the [rebuild instructions](Docs/Source.md). |

Speaker notes stay in the editable document. Export HTML or PDF to share the presentation. Opening an exported HTML file in a browser starts the player. The Mac editor can reopen its own documents and compatible HTML copies containing editor data. It does not import PowerPoint, Keynote, arbitrary HTML or Markdown.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| New, open, save | ⌘N, ⌘O, ⌘S |
| Save a copy | ⇧⌘S |
| Add or duplicate a slide | ⇧⌘M, ⌘D |
| Toggle speaker notes | ⌥⌘N |
| Play from here or from the start | ⌘Return, ⇧⌘Return |
| Step forward or back, including reveals | →, ← |
| Skip to the next or previous slide | ↓, ↑ |
| Jump to a slide during playback | Type the number and press Return |
| End the show | Esc |
| Export HTML or PDF | ⌘E, ⌘P |

## Build from source

Use macOS 14 or later, the Xcode Command Line Tools and [uv](https://docs.astral.sh/uv/getting-started/installation/). The build obtains a managed Python and locked dependencies for the bundled CLI. The downloaded app includes everything needed to build Markdown.

~~~sh
git clone https://github.com/Moe-Zbeeb/colloquium-mac.git
cd colloquium-mac
sh build.sh
open ".build/Colloquium Mac.app"
~~~

Run **sh build.sh test** in a logged-in macOS desktop session to exercise the editor and exports. The test build has its own bundle identifier. Its sample outputs go to **.build/QA**.

The app uses one WebKit view, renders thumbnails near the visible area, and renders PDF pages one at a time. Large images are resized to a maximum edge of 2,400 pixels on import, except for SVGs. Save regularly when working with image-heavy decks.

## Project structure

- [Sources](Sources) contains the Swift window, native menus, file operations and PDF writer.
- [Editor](Editor) contains the editor and presentation controls.
- [Library](Library) holds the slide templates and theme.
- [Tools](Tools) assembles the offline editor and tests it.

## Credits

This independent Mac editor uses the presentation engine and theme from [Nathan Lambert’s Colloquium](https://github.com/natolambert/colloquium). The app includes the upstream [Markdown CLI and examples](Vendor/README.md).

Bundled components include [Colloquium 0.3.1](Vendor/Colloquium/LICENSE), [KaTeX 0.16.21](Vendor/KaTeX/LICENSE.txt), [Highlight.js 11.11.1](Vendor/Highlight/LICENSE.txt), [Poppins](Vendor/Fonts/Poppins-OFL.txt) and [Rubik](Vendor/Fonts/Rubik-OFL.txt). Their license notices are included in the repository and the HTML and source exports.
