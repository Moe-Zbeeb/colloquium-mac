import base64
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
vendor = root / "Vendor"
upstream = vendor / "Colloquium"
default_theme = upstream / "colloquium/themes/default"
library = root / "Library"
editor = root / "Editor"


def read(path):
    return path.read_text(encoding="utf-8")


def packed(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")


def font(path):
    return "data:font/woff2;base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def script(source, attributes=""):
    return "<script" + attributes + ">\n" + source.replace("</script", r"<\/script") + "\n</script>\n"


def styles(theme, assets):
    math = vendor / "KaTeX"
    css = re.sub(
        r"src:url\((fonts/[^)]+\.woff2)\)[^}]+",
        lambda match: 'src:url("' + font(math / match[1]) + '") format("woff2")',
        read(math / "katex.min.css"),
    )
    if "url(fonts/" in css:
        raise ValueError("Missing inline math font")
    for name, data in assets.items():
        theme = theme.replace("assets/" + name, data)
    return "\n".join([css, read(default_theme / "theme.css"), theme])


def notices():
    paths = [upstream / "LICENSE", vendor / "KaTeX/LICENSE.txt", vendor / "Highlight/LICENSE.txt"]
    licenses = {p.parent.name + "-LICENSE.txt": read(p) for p in paths}
    licenses.update({p.name: read(p) for p in sorted((vendor / "Fonts").glob("*-OFL.txt"))})
    return licenses


def player():
    navigation = read(default_theme / "presentation.js").replace(
        " + this._getSlideTitle(slide, i) + ",
        " + this._getSlideTitle(slide, i).replaceAll('&', '&amp;').replaceAll('<', '&lt;') + ",
    )
    controls = """
</div>
<button class="colloquium-present" title="Present (F)">&#9654;</button>
<button class="colloquium-picker-trigger" title="Open slide picker">
    <span class="colloquium-picker-trigger-label">Slides</span>
    <span class="colloquium-picker-trigger-count">1 / 1</span>
</button>
<div class="colloquium-progress" data-main-slides="1">
    <div class="colloquium-progress-bar" style="width: 0%"></div>
</div>
"""
    return controls + script(navigation) + script(read(vendor / "ColloquiumRender.js")) + "</body>\n</html>\n"


def prepare(destination):
    layouts = json.loads(read(library / "layouts.json"))
    example = json.loads(read(root / "Examples/Commute.colloquium"))
    for layout in layouts:
        expected = set(range(len(layout["fields"])))
        for field in ("html", "md"):
            actual = {int(i) for i in re.findall(r"ZZFIT(\d+)ZZ", layout[field])}
            if expected != actual:
                raise ValueError(f"Invalid {field} fields for {layout['name']}")
    for slide in example["slides"]:
        if len(slide["fields"]) != len(layouts[slide["layout"]]["fields"]):
            raise ValueError("Example has incompatible fields")
    theme = read(library / "theme.css")
    assets = {p.name: font(p) for p in sorted((vendor / "Fonts").glob("*.woff2"))}
    kit = {
        "frames": layouts,
        "theme": theme,
        "assets": assets,
        "guide": read(root / "Docs/Source.md"),
        "front": """---
title: "Presentation"
author: "Your name"
custom_css: theme.css
image_zoom: true
footer:
  left: "Event"
  center: "Presentation"
  right: "{n}/{N}" """.rstrip(),
        "head": """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Presentation</title>
""",
        "body": '\n</head>\n<body class="colloquium-image-zoom">\n<div class="colloquium-deck">\n',
        "end": player(),
    }
    libraries = '<style id="deck-css">\n' + styles(theme, assets) + "\n</style>\n"
    for name in ["KaTeX/katex.min.js", "Highlight/highlight.min.js"]:
        libraries += script(read(vendor / name), " data-library")
    libraries += script(packed(notices()), ' type="application/json" id="third-party-notices"')
    replacements = {
        "@STYLE@": libraries,
        "@UI@": read(editor / "editor.css"),
        "@DATA@": packed(kit),
        "@EXAMPLE@": packed(example),
        "@GUIDE@": read(editor / "guide.html"),
        "@ACTIONS@": read(editor / "actions.js"),
        "@CODE@": read(editor / "editor.js"),
    }
    document = re.sub(r"@[A-Z]+@", lambda match: replacements[match[0]], read(editor / "editor.html"))
    destination.mkdir(exist_ok=True, parents=True)
    (destination / "studio.html").write_text(document, encoding="utf-8")
    print(f"Prepared {len(layouts)} layouts and {len(example['slides'])} example slides")


if __name__ == "__main__":
    prepare(Path(sys.argv[1]))
