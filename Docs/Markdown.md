# Your first Colloquium Markdown deck

Colloquium Mac includes the [original Colloquium 0.3.1 library](https://github.com/natolambert/colloquium/tree/v0.3.1), its command-line tool and eight examples by Nathan Lambert. You can edit and build them without installing Python.

## Change a title and play the result

1. In Colloquium Mac, choose **Markdown → Copy Example Projects**. Pick a folder you can edit. Finder selects `hello/hello.md` in the new copy.
2. Open `hello.md` in a plain-text editor. Change the heading `# Hello Colloquium` to the title of your talk. Save the file.
3. In Colloquium Mac, press **⇧⌘B** and choose `hello.md`. Double-click the resulting `hello.html` in Finder.
4. Use **→** to advance. Change another line in the Markdown file and build again. The app asks before replacing an existing output.

Keep `logo.png`, `mark.webp` and `refs.bib` with the project. Build only projects you trust. Markdown can include HTML, reference local files and load resources from the web.

## Where to look next

| Try | What to change |
| --- | --- |
| `hello/hello.md` | A title, equation, code block or citation |
| `animations/animations.md` | The order in which bullet points appear |
| `chapters/chapters.md` | Chapter titles and navigation |
| `custom-css/custom-css.md` | The adjacent stylesheet |
| `figure-title/figure-title.md` | A figure and its title |
| `footnotes/footnotes.md` | A footnote or reference |
| `rows-and-columns/rows-and-columns.md` | A multi-column layout |
| `title-slides/title-slides.md` | The opening slide |

Each project includes a short README. The [upstream reference](https://github.com/natolambert/colloquium/blob/v0.3.1/README.md) covers directives, citations and templates.

## Build a PowerPoint file

Choose **Markdown → Export Markdown to PowerPoint** and select `hello.md`. The app puts `hello.pptx` beside it. Check the layout and speaker notes before sharing. The converter supports standard Markdown content. Custom HTML, CSS and browser interactions may look different or be omitted.

## Use the command line

Choose **Markdown → Copy CLI Command**. This copies the quoted path to the tool inside this particular app. Paste it in Terminal and add a space followed by `--version` or `--help`.

For a live preview, open Terminal in the `hello` folder and append `serve hello.md` to that command. Open the local address it prints. Press **Control-C** to stop the preview. The Mac editor starts no server during normal editing.

The original CLI can also export PDFs, capture slides and make preview images. Its PDF and preview commands need a compatible Chromium browser. Slide capture also needs Ghostscript. The Mac editor’s own PDF export works without those tools.
