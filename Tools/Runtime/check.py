import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile


def check(app):
    runtime = app.resolve() / "Contents/Resources/CLI"
    with tempfile.TemporaryDirectory(prefix="Colloquium CLI ") as name:
        folder = Path(name)
        projects = folder / "Example projects – test"
        shutil.copytree(runtime / "examples", projects)

        def run(*args):
            result = subprocess.run(
                [runtime / "colloquium", *args],
                env={"HOME": str(folder), "PATH": str(folder / "empty"), "LANG": "en_US.UTF-8"},
                cwd=folder, text=True, capture_output=True, timeout=30,
            )
            if result.returncode:
                raise RuntimeError(result.stderr or result.stdout)
            return result.stdout.strip()

        assert run("--version") == "colloquium 0.3.1"
        examples = sorted(path / f"{path.name}.md" for path in projects.iterdir() if path.is_dir())
        assert len(examples) == 8
        for source in examples:
            run("build", source)
            html = source.with_suffix(".html").read_text()
            assert '<section class="slide ' in html and "colloquium-progress" in html, source
        sample = projects / "hello/hello.md"
        assert 'class="colloquium-reference"' in sample.with_suffix(".html").read_text()
        slides = folder / "Hello.pptx"
        run("export", sample, "--pptx", "-o", slides)
        with ZipFile(slides) as archive:
            assert archive.testzip() is None
            assert len([s for s in archive.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", s)]) > 10
            assert b"Mention future plans" in archive.read("ppt/notesSlides/notesSlide1.xml")
        print("Verified the bundled CLI, eight Markdown examples, citations and PowerPoint notes without a system Python")


if __name__ == "__main__":
    check(Path(sys.argv[1]))
