"""Public deployment packages must not contain private or generated sources."""

import contextlib
import importlib.util
import io
from pathlib import Path
import tempfile
import unittest
from unittest import mock
import zipfile


ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "package_planning_tools", ROOT / "scripts" / "package-planning-tools.py"
)
packager = importlib.util.module_from_spec(spec)
spec.loader.exec_module(packager)


class PlanningPackageTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name)
        self.build = self.root / "build"
        self.host = self.root / "host"
        self.archive = self.root / "output" / "tools.zip"
        self.build.mkdir()
        self.host.mkdir()
        (self.build / "index.html").write_text("<html>Public tools</html>")
        (self.host / "server.mjs").write_text("console.log('host');")
        (self.host / "package.json").write_text('{"private": true}')
        for name, value in (
            ("ROOT", self.root), ("BUILD", self.build),
            ("HOST", self.host), ("ARCHIVE", self.archive),
        ):
            patch = mock.patch.object(packager, name, value)
            patch.start()
            self.addCleanup(patch.stop)

    def test_only_public_build_and_runtime_are_packaged(self):
        (self.build / "assets").mkdir()
        (self.build / "assets" / "tools.js").write_text("console.log('tools');")
        (self.root / ".env.local").write_text("PRIVATE_CONFIGURATION=excluded")
        with contextlib.redirect_stdout(io.StringIO()):
            packager.package()
        with zipfile.ZipFile(self.archive) as archive:
            self.assertEqual(set(archive.namelist()), {
                "public/index.html", "public/assets/tools.js",
                "server.mjs", "package.json",
            })
            self.assertEqual(archive.read("public/index.html"), b"<html>Public tools</html>")

    def test_rejects_hidden_files_maps_and_symlink_directories(self):
        outside = self.root / "private"
        outside.mkdir()
        (outside / "config.json").write_text('{"private": true}')
        for name in (".env", "tools.js.map", "linked"):
            with self.subTest(name=name):
                path = self.build / name
                if name == "linked":
                    path.symlink_to(outside, target_is_directory=True)
                else:
                    path.write_text("excluded")
                try:
                    with self.assertRaises(RuntimeError):
                        packager.package()
                    self.assertFalse(self.archive.exists())
                finally:
                    path.unlink()

    def test_missing_build_stops_packaging(self):
        (self.build / "index.html").unlink()
        with self.assertRaisesRegex(RuntimeError, "build:public"):
            packager.package()
        self.assertFalse(self.archive.exists())


if __name__ == "__main__":
    unittest.main()
