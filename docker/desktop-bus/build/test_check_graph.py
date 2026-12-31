# Duskcue — Self-hosted media streaming server
# Copyright (C) 2026-2026 Duskcue Contributors
# Licensed under AGPL-3.0. See LICENSE for details.

import unittest

from check_graph import verify_graph


TREE = """0zbus v5.19.2|async-io,blocking-api,default
1notify-rust v4.18.0|default,zbus
1secret-service v5.1.0|crypto-rust
1tauri-plugin-notification v2.8.1|
1tauri-plugin-single-instance v2.5.5|deep-link
1zbus-secret-service-keyring-store v1.0.0|crypto-rust
"""


class GraphTests(unittest.TestCase):
    def test_patched_line_and_unordered_callers(self):
        verify_graph(TREE)
        root, *callers = TREE.replace("5.19.2", "5.19.3").splitlines()
        verify_graph("\n".join([root, *reversed(callers)]))

    def test_missing_mixed_or_unreviewed_dependencies(self):
        for value in (
            "", TREE + "0zbus v6.11.1|proxy", TREE.split("1secret-service")[0],
            TREE.replace("5.19.2", "5.19.1"), TREE.replace("5.19.2", "6.11.1"),
            TREE.replace("5.19.2", "5.19.2-rc.1"), TREE.replace("1notify", "2notify"),
            TREE.replace("notify-rust", "other"), TREE.replace("notify-rust", "secret-service"),
        ):
            with self.subTest(tree=value), self.assertRaises(ValueError):
                verify_graph(value)

    def test_missing_features(self):
        for flag in ("async-io", "blocking-api", ",zbus", "deep-link", "crypto-rust"):
            with self.subTest(flag=flag), self.assertRaises(ValueError):
                verify_graph(TREE.replace(flag, ""))


if __name__ == "__main__":
    unittest.main()
