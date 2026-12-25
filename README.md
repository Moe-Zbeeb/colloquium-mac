# Colloquium Mac

A Mac editor for research talks. Click to edit equations, figures, citations and speaker notes. Present full screen, export an offline deck or build a Markdown project with the included [Colloquium library](Vendor/Colloquium).

**[Download for Apple silicon](https://github.com/Moe-Zbeeb/colloquium-mac/releases/download/v1.1.0/Colloquium-Mac-1.1.0-arm64.dmg)** · [ZIP and checksums](https://github.com/Moe-Zbeeb/colloquium-mac/releases/tag/v1.1.0) · [User guide](Docs/Guide.md) · [What changed](CHANGELOG.md)

![Colloquium Mac editing an equation with slide thumbnails on the left and Quick Actions in the toolbar](Docs/editor.png)

## Install

On an Apple silicon Mac running macOS 14 or later, open the disk image and drag **Colloquium Mac** to **Applications**. The app includes the original Colloquium 0.3.1 command-line tool, its Python runtime, PowerPoint support for Markdown and eight editable example projects. You can use the editor and build Markdown without installing Python or starting a server.

This independent build has an ad-hoc signature and no Apple notarization. macOS may block it. Read [Apple’s guidance for downloaded apps](https://support.apple.com/en-us/102445) or [build locally](#build-from-source).

## Make a talk

1. Open the [example deck](Examples/Commute.colloquium) from **File → Open Example Presentation**, or press **⌘N**. Click text to edit it.
2. Choose **Add slide** for the layout gallery. Try *Equation*, *Full figure*, *Predict and reveal* or *Project timeline*.
3. Press **⌘K** to search actions and layouts. Use **⌘F** to find a slide by number or text.
4. Save an editable copy with **⌘S**. Press **⌘Return** to present. Move the pointer near the bottom to see the controls.
5. Press **⌘/** for keyboard shortcuts. See the [user guide](Docs/Guide.md) for figures, timeline logos and sharing.

## Start with Markdown

Choose **Markdown → Copy Example Projects**, edit `hello/hello.md` and press **⇧⌘B** to build it. The resulting HTML file appears in Finder. See the [Markdown walkthrough](Docs/Markdown.md) or browse the [original examples](Vendor/Colloquium/examples).

| Goal | Choose |
| --- | --- |
| Continue editing slides and private notes | **Save** as `.colloquium` |
| Share one offline file with animations | **Export → Offline presentation** |
| Send a handout with completed reveals | **Export → Save as PDF** |
| Work with Markdown, CSS and images | **Export → Colloquium source** |
| Convert standard Markdown to `.pptx` | **Markdown → Export Markdown to PowerPoint** |

The visual editor opens `.colloquium` and compatible editable HTML copies. The Markdown tools build separate projects. They do not import PowerPoint or Keynote, and the PowerPoint converter cannot reproduce arbitrary HTML layouts.

## Build from source

Use macOS 14 or later, Xcode Command Line Tools and [uv](https://docs.astral.sh/uv/getting-started/installation/). A normal clone includes the upstream source. The first build downloads managed Python and locked dependencies.

~~~sh
git clone https://github.com/Moe-Zbeeb/colloquium-mac.git
cd colloquium-mac
sh build.sh
open ".build/Colloquium Mac.app"
~~~

Run `sh build.sh test` in a logged-in Mac desktop session. [Testing and packaging](Docs/Development.md) covers the 1,000-slide test, memory checks and release build.

## Credits

This independent Mac editor uses [Nathan Lambert’s Colloquium](https://github.com/natolambert/colloquium/tree/v0.3.1). The [upstream source and checksums](Vendor/README.md) are included. The Mac app, its example document and its visual layouts are maintained separately.

Bundled components include [Colloquium](Vendor/Colloquium/LICENSE), [KaTeX](Vendor/KaTeX/LICENSE.txt), [Highlight.js](Vendor/Highlight/LICENSE.txt), [Poppins](Vendor/Fonts/Poppins-OFL.txt) and [Rubik](Vendor/Fonts/Rubik-OFL.txt). HTML and source exports include their notices. The command-line runtime includes dependency licenses under `Contents/Resources/CLI/Licenses`.
