import hashlib
import os
import platform
import shutil
import subprocess
import sys
import sysconfig
from importlib.metadata import distribution
from pathlib import Path

root = Path(__file__).resolve().parents[2]
tools = root / "Tools/Runtime"
build = root / ".build"
runtime = build / "runtime-dist/colloquium"
manifest = root / "Vendor/Colloquium.sha256"
resources = Path(sys.argv[1]).resolve()
stamp = build / "runtime-digest"
packages = (
    "colloquium", "latexcodec", "lxml", "markdown-it-py", "mdit-py-plugins", "mdurl",
    "packaging", "pillow", "pybtex", "pyinstaller", "python-pptx", "pyyaml",
    "typing-extensions", "xlsxwriter",
)


def verify_source():
    files = []
    for line in manifest.read_text().splitlines():
        digest, name = line.split("  ", 1)
        path = root / name
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError(f"Upstream file does not match the pinned release: {name}")
        files.append(path)
    return files


def bundle_runtime():
    digest = hashlib.sha256((sys.version + platform.machine()).encode())
    for path in [manifest, tools / "entry.py", tools / "pyproject.toml", tools / "uv.lock", Path(__file__)]:
        digest.update(path.read_bytes())
    if stamp.is_file() and stamp.read_text() == digest.hexdigest() and (runtime / "colloquium").is_file():
        return
    stamp.unlink(missing_ok=True)
    os.environ["PYINSTALLER_CONFIG_DIR"] = str(build / "runtime-cache")
    pptx = distribution("python-pptx")
    oxml = pptx.locate_file("pptx/oxml/__init__.py")
    subprocess.run([
        sys.executable, "-m", "PyInstaller", "--noconfirm", "--onedir", "--noupx",
        "--log-level", "WARN", "--name", "colloquium", "--distpath", str(runtime.parent),
        "--workpath", str(build / "runtime-work"), "--specpath", str(build / "spec"),
        "--collect-data", "colloquium", "--collect-data", "pptx",
        "--add-data", f"{oxml}:pptx/oxml", "--collect-submodules", "pybtex",
        "--copy-metadata", "pybtex", "--exclude-module", "tkinter",
        "--exclude-module", "setuptools", "--exclude-module", "pytest", str(tools / "entry.py")
    ], check=True)
    stamp.write_text(digest.hexdigest())


def licenses(folder):
    folder.mkdir(parents=True)
    shutil.copyfile(Path(sysconfig.get_path("stdlib")) / "LICENSE.txt", folder / "Python.txt")
    for package in packages:
        dist = distribution(package)
        sections = []
        for path in dist.files or []:
            if path.name.lower().startswith(("license", "copying", "notice")) and path.suffix != ".py":
                sections.append(f"{path}\n\n{dist.locate_file(path).read_text(encoding='utf-8')}")
        if not sections:
            raise ValueError(f"No license for {package}")
        (folder / f"{package}-{dist.version}.txt").write_text("\n\n".join(sections), encoding="utf-8")


def install():
    source_files = verify_source()
    bundle_runtime()
    target = resources / "CLI"
    if target.exists():
        shutil.rmtree(target)
    shutil.copytree(runtime, target, symlinks=True)
    licenses(target / "Licenses")
    for path in source_files:
        relative = path.relative_to(root / "Vendor/Colloquium")
        if relative.parts[0] in {"examples", "README.md", "LICENSE"}:
            dest = target / relative
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(path, dest)
    shutil.copyfile(root / "Docs/Markdown.md", target / "examples/README.md")
    subprocess.run([target / "colloquium", "--version"], check=True)


if __name__ == "__main__":
    install()
