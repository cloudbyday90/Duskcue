# Duskcue — Self-hosted media streaming server
# Copyright (C) 2026-2026 Duskcue Contributors
# Licensed under AGPL-3.0. See LICENSE for details.

import hashlib
import importlib.util
import json
import lzma
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location("evidence", HERE / "linux_evidence.py")
evidence = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(evidence)
COMMIT = "3" * 40
LIB = "build/duskcue-lib-tests"
STOP = "build/playback-stop-contract"


def files(root):
    return {p.relative_to(root): p.read_bytes() for p in root.rglob("*") if p.is_file()}


class EvidenceTests(unittest.TestCase):
    def setUp(self):
        context = tempfile.TemporaryDirectory()
        self.addCleanup(context.cleanup)
        self.root = Path(context.name) / "source"
        self.stage = Path(context.name) / "packed"
        (self.root / "build").mkdir(parents=True)
        (self.root / ".logs").mkdir()
        (self.root / ".logs/.diagnostic").write_bytes(b"retain on failure")
        (self.root / "result.json").write_text("{}")

    def fixture(self, arch="amd64", status="passed"):
        machine = 62 if arch == "amd64" else 183
        records = {}
        for key, path in (("libTest", LIB), ("stopContract", STOP)):
            data = b"\x7fELF\x02\x01\x01" + bytes(11) + bytes([machine, 0]) + key.encode() * 30000
            (self.root / path).write_bytes(data)
            records[key] = {"path": path, "sha256": hashlib.sha256(data).hexdigest()}
        common = dict(version=1, architecture=arch, source={"commit": COMMIT}, artifacts=records)
        result = dict(common, kind="duskcue-linux-qualification", status=status, finishedAt="done")
        build = dict(common, kind="duskcue-linux-test-artifacts", status="passed")
        (self.root / "result.json").write_text(json.dumps(result))
        (self.root / "build/artifact-manifest.json").write_text(json.dumps(build))

    def verify_pair(self, arch, status):
        self.fixture(arch, status)
        before = files(self.root)
        evidence.pack(self.root, self.stage, arch, COMMIT)
        self.assertEqual(before, files(self.root))
        for path in (LIB, STOP):
            self.assertFalse((self.stage / path).exists())
            self.assertTrue((self.stage / (path + ".xz")).is_file())
        evidence.restore(self.stage, arch, COMMIT)
        self.assertEqual(before, files(self.stage))
        evidence.restore(self.stage, arch, COMMIT)
        self.assertEqual(before, files(self.stage))

    def test_amd64_success(self):
        self.verify_pair("amd64", "passed")

    def test_arm64_failure_preserves_original_status_and_hidden_files(self):
        self.verify_pair("arm64", "failed")

    def test_partial_build_does_not_publish_or_touch_source(self):
        before = files(self.root)
        with self.assertRaises((KeyError, ValueError)):
            evidence.pack(self.root, self.stage, "amd64", COMMIT)
        self.assertEqual(before, files(self.root))
        self.assertFalse(self.stage.exists())

    def test_changed_binary_refuses_pack_and_preserves_raw_diagnostics(self):
        self.fixture()
        with (self.root / STOP).open("ab") as output:
            output.write(b"changed")
        before = files(self.root)
        with self.assertRaisesRegex(ValueError, "digest"):
            evidence.pack(self.root, self.stage, "amd64", COMMIT)
        self.assertEqual(before, files(self.root))

    def test_source_architecture_and_manifest_agreement(self):
        self.fixture()
        for arch, commit in [("arm64", COMMIT), ("amd64", "4" * 40)]:
            with self.assertRaisesRegex(ValueError, "identity"):
                evidence.pack(self.root, self.stage, arch, commit)
        path = self.root / "result.json"
        result = json.loads(path.read_bytes())
        result["artifacts"]["libTest"]["path"] = "../outside"
        path.write_text(json.dumps(result))
        with self.assertRaisesRegex(ValueError, "inconsistent"):
            evidence.pack(self.root, self.stage, "amd64", COMMIT)

    def test_no_link_traversal(self):
        self.fixture()
        link = self.root / "foreign"
        try:
            link.symlink_to(self.root, target_is_directory=True)
        except OSError as error:
            if os.name != "nt" or error.winerror != 1314:
                raise
            self.skipTest("Windows symlink privilege unavailable")
        with self.assertRaisesRegex(ValueError, "link"):
            evidence.pack(self.root, self.stage, "amd64", COMMIT)

    def test_corruption_trailing_stream_and_expansion_refuse_both_files(self):
        self.fixture()
        evidence.pack(self.root, self.stage, "amd64", COMMIT)
        stream = self.stage / (STOP + ".xz")
        original = stream.read_bytes()
        for bad in [original[:-1], original + b"x", original * 2, lzma.compress(bytes(64)),
                    (self.stage / (LIB + ".xz")).read_bytes()]:
            stream.write_bytes(bad)
            with self.assertRaises((ValueError, lzma.LZMAError)):
                evidence.restore(self.stage, "amd64", COMMIT)
            self.assertFalse((self.stage / LIB).exists())
            self.assertFalse((self.stage / STOP).exists())
        stream.write_bytes(original)
        with patch.object(evidence, "MAX_BINARY", 65536), self.assertRaisesRegex(ValueError, "Oversized"):
            evidence.restore(self.stage, "amd64", COMMIT)

    def test_mixed_and_missing_pairs_never_overwrite(self):
        self.fixture()
        evidence.pack(self.root, self.stage, "amd64", COMMIT)
        (self.stage / LIB).write_bytes(b"existing")
        with self.assertRaises(ValueError):
            evidence.restore(self.stage, "amd64", COMMIT)
        self.assertEqual((self.stage / LIB).read_bytes(), b"existing")
        (self.stage / LIB).unlink()
        (self.stage / (STOP + ".xz")).unlink()
        with self.assertRaises(ValueError):
            evidence.restore(self.stage, "amd64", COMMIT)


class WorkflowTests(unittest.TestCase):
    def test_originals_remain_available_and_caption_checks_follow_restore(self):
        workflow = (HERE.parents[1] / ".github/workflows/tonight-qualification.yml").read_text()
        self.assertEqual(workflow.count("retention-days: 14"), 4)
        self.assertEqual(workflow.count("include-hidden-files: true"), 4)
        for job, arch, name in [("linux-ffmpeg", "amd64", "tonight-linux"),
                                ("linux-ffmpeg-arm64", "arm64", "tonight-linux-arm64")]:
            producer = workflow.split("\n  " + job + ":\n")[1].split("\n\n  ")[0]
            self.assertIn('scripts/qualification/linux.mjs --commit "$GITHUB_SHA"', producer)
            self.assertIn("!cancelled() && steps.qualify.outputs.artifact_dir != ''", producer)
            self.assertIn('pack "$SOURCE" ' + arch + ' "$GITHUB_SHA"', producer)
            self.assertIn("if: always()\n        uses: actions/upload-artifact@", producer)
            self.assertIn("name: " + name + "-${{ github.sha }}", producer)
            self.assertIn("steps.pack.outcome == 'success' && format('{0}/tonight-packed', runner.temp)"
                          " || steps.qualify.outputs.artifact_dir || format('{0}/" + name + "', runner.temp)", producer)
            self.assertIn("steps.pack.outcome == 'success' && '0' || '6'", producer)
        browser = workflow.split("\n  web-browser:\n")[1].split("\n  native-windows:")[0]
        previous = -1
        for gate in ["needs: [web-checks, linux-ffmpeg]", "actions/download-artifact@",
                     "name: tonight-linux-${{ github.sha }}", 'restore "$RUNNER_TEMP/tonight-linux" amd64',
                     "web-captions.mjs artifact", "run test:e2e", "web-captions.mjs results",
                     "playwright.static.config.js", "if: always()\n        uses: actions/upload-artifact@"]:
            previous = browser.index(gate, previous + 1)


if __name__ == "__main__":
    unittest.main()
