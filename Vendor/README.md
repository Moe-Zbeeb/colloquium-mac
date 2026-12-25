# Colloquium source

[Colloquium](Colloquium) contains the original Python package, its eight example projects, documentation, tests, lockfile and license from [Nathan Lambert’s v0.3.1 release](https://github.com/natolambert/colloquium/tree/v0.3.1) at commit `249fe63af0fe7e503b87e1768d26506c990b23a2`. These are regular files in this repository. A normal clone includes them.

The app reads its player and default theme directly from that package. The Mac adapter is in [ColloquiumRender.js](ColloquiumRender.js). The original files remain unchanged. Upstream repository automation, agent configuration and release instructions are omitted.

## Checking the source

Run the upstream suite from the repository root with [uv](https://docs.astral.sh/uv/).

```sh
UV_PROJECT_ENVIRONMENT="$PWD/.build/upstream" uv run --directory Vendor/Colloquium --locked --extra dev --extra pptx --python 3.12 pytest -q
```

The builder verifies the 73 original files against [their checksums](Colloquium.sha256). For an update, compare new upstream files and dependencies, refresh this manifest and the runtime lock, run both test suites and update this revision. The [MIT license](Colloquium/LICENSE) travels with the library.
