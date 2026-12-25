# Editing your Colloquium source

This folder contains `slides.md`, `theme.css` and `assets`. Keep them together. The Markdown uses HTML layouts for the Mac editor’s research slides. The assets folder holds images, fonts and license notices.

## Build with Colloquium Mac

1. Edit `slides.md` in a text editor and save it.
2. In Colloquium Mac, choose **Markdown → Build Markdown as HTML** or press **⇧⌘B**.
3. Choose `slides.md`. Open `slides.html` from Finder. Rebuild after making changes.

Build only Markdown you trust. A project can reference local files and include HTML. The generated page may load remote resources and link to assets in this folder. Use the editor’s **Export → Offline presentation** for a single file to share.

## Use Terminal

Choose **Markdown → Copy CLI Command** and paste it into Terminal. Add a space followed by `build slides.md` or `serve slides.md`. Run the command from this folder. Press **Control-C** to stop a live preview.

On a machine without the Mac app, [uv](https://docs.astral.sh/uv/) can run the same [Colloquium release](https://github.com/natolambert/colloquium/tree/v0.3.1).

~~~sh
uvx --python 3.12 colloquium@0.3.1 build slides.md
~~~

Separate slides with three hyphens on a line. Preserve blank lines around Markdown inside HTML blocks. The PowerPoint converter is intended for standard Colloquium Markdown and cannot reproduce these HTML layouts.

Keep your original `.colloquium` document for the Mac editor. The source export omits the editable document and private speaker notes.
