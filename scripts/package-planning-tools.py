#!/usr/bin/env python3
"""Package only the public planning build and its dependency-free static host."""

import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / "apps/migration-advisor/packages/frontend/dist-public"
HOST = ROOT / "apps/planning-tools"
ARCHIVE = ROOT / "output/planning-tools.zip"


def package():
    if not (BUILD / "index.html").is_file():
        raise RuntimeError("Run the migration advisor build:public before packaging")
    if BUILD.is_symlink():
        raise RuntimeError("Public build must not be a symbolic link")
    entries = sorted(BUILD.rglob("*"))
    for path in entries:
        if path.is_symlink() or any(part.startswith(".") for part in path.relative_to(BUILD).parts):
            raise RuntimeError("Public build contains a hidden file or symbolic link")
        if path.suffix == ".map":
            raise RuntimeError("Public build must not contain source maps")
    assets = [path for path in entries if path.is_file()]
    ARCHIVE.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(ARCHIVE, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in assets:
            archive.write(path, "public/" + path.relative_to(BUILD).as_posix())
        for name in ("server.mjs", "package.json"):
            archive.write(HOST / name, name)
    with zipfile.ZipFile(ARCHIVE) as archive:
        required = {"public/index.html", "server.mjs", "package.json"}
        if not required.issubset(archive.namelist()) or archive.testzip() is not None:
            raise RuntimeError("Deployment archive failed verification")
        manifest = json.loads(archive.read("package.json"))
        if manifest.get("dependencies") or manifest.get("devDependencies"):
            raise RuntimeError("The public host must be dependency-free")
    print(ARCHIVE.relative_to(ROOT))


if __name__ == "__main__":
    package()
