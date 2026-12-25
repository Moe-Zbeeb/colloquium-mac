# Colloquium Mac user guide

[Install the app](../README.md#install) · [Build a Markdown project](Markdown.md) · [Changes in 1.1](../CHANGELOG.md)

## Edit a presentation

The first launch opens a sample talk about a bike commute. Press **⌘N** for a new presentation or **⌘O** for an existing file. Use **File → Open Recent** to return to a deck. The editor works on one document at a time.

Click the title, presenter name or email on the cover. Press **Return** to apply a change or **Esc** to cancel it. The contact fields also update the closing slide. The cover and closing slide stay in place.

Press **⇧⌘M** to open the gallery of 67 interior layouts. Select one to insert it after the current slide. Drag thumbnails to rearrange the middle slides, or use the up and down buttons above the canvas. **Duplicate** makes an independently editable copy.

| To show | Try this layout | Editing tip |
| --- | --- | --- |
| A paper’s main result | Paper spotlight | Click the citation to add a source link. |
| An equation | Equation | Type LaTeX without dollar signs. Check the preview before applying. |
| A chart | Full figure | Click the placeholder, drop an image or paste a figure. Add a description. |
| A question and answer | Predict and reveal | Choose **Show answer** to edit the hidden text. |
| Code | Code example | Paste Python without Markdown fences. Use **Apply** to keep line breaks. |
| A sequence of milestones | Project timeline | Click a marker to replace it with a logo. Each marker can be changed or cleared independently. |

The timeline starts at the bottom. Press **→** five times in Play to reveal the remaining milestones. Portrait slots are separate from the logos.

## Find a slide or run an action

![Quick Actions with a search field, slide and layout filters, and keyboard shortcuts](actions.png)

Press **⌘K** and type `PDF`, `Markdown` or `duplicate`. Use **↑** and **↓** to choose a result and **Return** to run it. **Esc** closes the list. Actions that cannot apply to the selected slide are omitted.

Press **⌘F**, or click the slide counter, to search only the slides. Type `12` to jump to slide 12, or use a phrase from the slide. The search includes layout names and visible slide fields. It omits speaker notes. Choose **Layouts** to insert a layout by name.

## Present

Press **⌘Return** to present from the current slide or **⇧⌘Return** to begin at the cover. Move the pointer near the lower edge for stepping, blanking and ending the show. The controls hide when the pointer moves away and becomes idle.

| While presenting | Control |
| --- | --- |
| Advance a reveal or slide | **→** or **Space** |
| Go back a step | **←** |
| Skip to the next or previous slide with reveals completed | **↓** or **↑** |
| Jump to a slide | Type its number and press **Return** |
| Enlarge a figure | Click the figure. Click again to return. |
| Pause the projector on a black screen | Press **B**. Press **B** again or click to resume. |
| End the show | **Esc** or **⌘.** |

These controls belong to the Mac app. The standalone HTML player has its own slide picker and navigation. Open the exported file once before your talk to check the browser and display.

## Save and share

Save the `.colloquium` document with **⌘S**. Use **⇧⌘S** to work on a new copy. Save regularly. The app remembers the last file, and **File → Open Recent → Clear Menu** clears that list and the last-opened preference.

Use **Notes** or **⌥⌘N** to write a private reminder. Notes stay in the editable document, so share the HTML or PDF when the audience should receive only the talk.

| Export | Contents |
| --- | --- |
| **Offline presentation** · ⌘E | One HTML file with fonts, images, equations and reveals. External links still require a connection. |
| **Save as PDF** · ⌘P | One 16∶9 page per slide. Reveals are complete and links are retained. |
| **Colloquium source** | A ZIP with `slides.md`, `theme.css`, figures, fonts, notices and [instructions](Source.md). Keep the extracted files together. |

**Markdown → Export Markdown to PowerPoint** accepts a standard Markdown project. It is separate from the three visual editor exports. Browser layouts and CSS do not always translate to PowerPoint. See the [Markdown walkthrough](Markdown.md) for a working example.

## Useful limits

- The visual editor opens native documents and editable HTML copies containing the saved data. A presentation-only HTML export, Markdown file, PDF, Keynote deck or PowerPoint file cannot be opened as an editable Mac deck.
- The editor accepts PNG, JPEG, WebP, AVIF and SVG. Each imported file can be up to 24 MiB. The longest edge of a raster figure is reduced to 2,400 pixels. Timeline logos are limited to 512 pixels. SVGs keep their original resolution.
- Undo and redo share up to 32 editing steps. The editor can discard older steps sooner when removed images accumulate. Save a separate copy before a major rewrite.
- The editor keeps the current document in memory. Large image-heavy talks still need free memory. The command-line tool runs on demand for Markdown builds.
- HTML built from a Markdown project can reference local images and web libraries. For an offline audience copy of a visual deck, choose **Export → Offline presentation**.

The in-app **Help** menu includes Getting Started, Using Markdown and Keyboard Shortcuts. Press **⌘/** for the shortcut reference.
