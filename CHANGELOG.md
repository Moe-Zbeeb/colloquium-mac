# Changes in Colloquium Mac 1.1.0

[User guide](Docs/Guide.md) · [Markdown projects](Docs/Markdown.md) · [Testing and packaging](Docs/Development.md)

## Implementation steps

| Step | Change | Commit |
| --- | --- | --- |
| 1. Original library | Added 73 unchanged files from Colloquium 0.3.1, including tests and examples. The editor reads the upstream theme and player from that source. | [`0a1c89e`](https://github.com/Moe-Zbeeb/colloquium-mac/commit/0a1c89eae237f3cf3b5f88bbcb4e6fbaf8c89b94) |
| 2. Single installation | Bundled the command-line tool, Python, Markdown dependencies and PowerPoint support. The build checks the upstream file hashes. | [`0cf1444`](https://github.com/Moe-Zbeeb/colloquium-mac/commit/0cf1444a361bed3459f5e75277ce17b68c49984e) |
| 3. Markdown menu | Added project copies, HTML builds, PowerPoint conversion and access to the CLI. A failed build leaves the previous output in place. | [`079701c`](https://github.com/Moe-Zbeeb/colloquium-mac/commit/079701c8a5e1ab5b64c4aa3ff327b0c912f95b28) |
| 4. Large decks | Limited the slide navigator to nearby thumbnails and adjusted the undo budget to account for removed images. | [`3b40aca`](https://github.com/Moe-Zbeeb/colloquium-mac/commit/3b40acaab3e57f7a86c9ad8976d931d026e7e92b) |
| 5. Quick Actions | Added ⌘K for commands and layouts, ⌘F for slide search, and shortcuts for moving slides. Search omits speaker notes. | [`ac9f5d7`](https://github.com/Moe-Zbeeb/colloquium-mac/commit/ac9f5d7af70edf54ce9dc5c91a6c0b60678688c8) |
| 6. Presenting | Added controls at the lower edge and a black screen toggle that preserves the current reveal. | [`f56a10c`](https://github.com/Moe-Zbeeb/colloquium-mac/commit/f56a10cee3a28b45cd4b6fdd871b94dde4f06a3c) |
| 7. In-app help | Added a getting started page, Markdown instructions and a keyboard reference under Help. | [`3bfd56a`](https://github.com/Moe-Zbeeb/colloquium-mac/commit/3bfd56ac11afa2e586b30a299120f97b16b4f751) |
| 8. Timeline logos | Made six milestones individually editable and preserved their images in the document, PDF, HTML and source ZIP. | [`20d3e94`](https://github.com/Moe-Zbeeb/colloquium-mac/commit/20d3e94cd9ab4b1ef70fab4463e0d29febfa53d4) |
| 9. Installer | Added local disk-image and ZIP packaging with checksums, signature verification and runtime checks. | [`dc85566`](https://github.com/Moe-Zbeeb/colloquium-mac/commit/dc85566baac990e44c5b1a4c55561bbe5e8477de) |
| 10. Existing decks | Recognized the registered document types used by earlier installations and added Open Recent. | [`02c0113`](https://github.com/Moe-Zbeeb/colloquium-mac/commit/02c01131c994a0948e5dce33edd9b59688539e32) |
| 11. Writing files | Sent groups of slides and individual assets to the file writer. Added an interrupted-write test and a large export test. | [`9ce42db`](https://github.com/Moe-Zbeeb/colloquium-mac/commit/9ce42db87ae5290360c8ac183276aa1261ff6fe4) |
| 12. Reading files | Read UTF-8 files in batches, handled split characters and tested recovery after invalid input. | [`578dcea`](https://github.com/Moe-Zbeeb/colloquium-mac/commit/578dceace70a22f8d6c71dcaa233c7cc4f9bf307) |
| 13. Example guide | Shipped a Markdown walkthrough alongside every copy of the example projects. | [`3e4311e`](https://github.com/Moe-Zbeeb/colloquium-mac/commit/3e4311eb72fa96c09d5834f5454bba033173224b) |

## Compatibility

Existing version 1 documents retain their format. A normal clone includes [the upstream package](Vendor/Colloquium) and its MIT license. The prebuilt app targets Apple silicon and macOS 14 or later.

[View the full change set](https://github.com/Moe-Zbeeb/colloquium-mac/compare/v1.0.0...v1.1.0)
