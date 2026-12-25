# Editing your Colloquium source

Keep the slides.md file, theme.css file and assets folder together. The Markdown includes the slide text and HTML layouts. The assets folder holds the figures, fonts and third-party notices.

To build a browser presentation with [Colloquium](https://github.com/natolambert/colloquium), install [uv](https://docs.astral.sh/uv/) and run this in the extracted folder.

~~~sh
uvx --python 3.12 colloquium@0.3.1 build slides.md
~~~

For a live preview, run the following command and press Control-C to stop it.

~~~sh
uvx --python 3.12 colloquium@0.3.1 serve slides.md
~~~

Separate slides with a line of three hyphens. Preserve the blank lines around Markdown inside HTML blocks.

The CLI may use online dependencies. Use the app’s HTML export for an offline presentation. To keep editing in the Mac app, save your original .colloquium document. It contains the speaker notes and editable fields.
