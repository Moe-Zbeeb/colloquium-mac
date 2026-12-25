# Building, testing and packaging

The [user guide](Guide.md) covers normal use. This page describes how to reproduce the build and verify changes.

## Build

Install the Xcode Command Line Tools and [uv](https://docs.astral.sh/uv/getting-started/installation/) on macOS 14 or later. From the repository root, run the following commands.

~~~sh
sh build.sh
open ".build/Colloquium Mac.app"
~~~

The first build needs network access. The script asks uv for a managed Python 3.12.13 and uses [the runtime lockfile](../Tools/Runtime/uv.lock). It creates the environment under `.build` and uses the checked-in Colloquium source. No second clone or submodule command is needed.

| Directory | Responsibility |
| --- | --- |
| [Sources](../Sources) | AppKit window and menus, WebKit communication, document I/O, Markdown builds and PDF rendering |
| [Editor](../Editor) | Visual editing, Quick Actions, navigation, help and presentation controls |
| [Library](../Library) | The 69 layouts, field values and presentation CSS |
| [Vendor](../Vendor) | The original Colloquium package and bundled fonts and libraries |
| [Tools](../Tools) | Offline editor assembly, runtime packaging and native tests |

The Python runtime is packaged in a directory under `Contents/Resources/CLI`. The normal editor runs in a single WebKit view. Markdown commands launch the bundled executable as a separate process, wait for the result and reveal the file in Finder. They do not install a global command or run a background service.

## Run the checks

Use a logged-in macOS desktop session. The test app has its own bundle identifier and skips document registration and recent-file writes.

~~~sh
sh build.sh test
COLLOQUIUM_STRESS=1 sh build.sh test
UV_PROJECT_ENVIRONMENT="$PWD/.build/upstream" uv run --directory Vendor/Colloquium --locked --extra dev --extra pptx --python 3.12 pytest -q
~~~

The regular test checks all 69 layouts, native shortcuts, search, editing, UTF-8 input, notes, undo, presentation steps, six timeline logos and all three visual exports. It loads a 1,000-slide synthetic deck, checks the selected thumbnail after long jumps, and verifies that the navigator releases its buttons during playback. The sample files and screenshots go to `.build/QA`.

The stress setting runs a separate save, HTML, ZIP and reopen test with 32 embedded figures. The test checks the resulting sizes, selected slide, non-ASCII title, notes and image decoding. The last command runs the original library’s tests. See [upstream provenance](../Vendor/README.md) before updating those files.

### Measuring memory

Build the test app first, then run this from the repository root.

~~~sh
/usr/bin/time -l env COLLOQUIUM_STRESS=1 TEST_OUTPUT="$PWD/.build/QA" ".build/Colloquium Tests.app/Contents/MacOS/Colloquium"
~~~

The reported peak memory footprint covers the native process. WebKit also uses separate processes. Use Activity Monitor or Instruments for a broader picture. Use the test to compare builds. Actual memory use varies with the deck.

### What to check manually

1. Open the example, choose **⌘K**, search for a layout and insert it. Undo the insertion.
2. Save and reopen a deck. Check that the current slide, links and private notes survived.
3. Present a timeline, blank the display with **B**, resume and advance once. The reveal should move one step.
4. Open exported HTML without a network connection. Check a formula, a reveal and a figure. Verify that the PDF contains one page per slide.
5. Copy the Markdown projects twice. Both folders should remain available. Build `hello/hello.md` as HTML and PowerPoint.

## Package a local release

~~~sh
sh Tools/package.sh
(cd .build/release && shasum -a 256 -c SHA256SUMS)
~~~

The script builds the app, uses dmgbuild to create a disk image and also writes a ZIP. It verifies the mounted app, checks the Applications link, extracts the ZIP, and tests the CLI from both copies with an empty command search path. Those tests build all eight projects, check a citation and inspect the PowerPoint speaker notes.

The artifacts are in `.build/release`. The build signs locally with an ad-hoc signature. It does not upload artifacts or request Apple notarization.
