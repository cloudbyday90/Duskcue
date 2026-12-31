# Duskcue — Self-hosted media streaming server
# Copyright (C) 2026-2026 Duskcue Contributors
# Licensed under AGPL-3.0. See LICENSE for details.

import re
import subprocess

CALLERS = {
    "notify-rust": {"zbus"},
    "secret-service": {"crypto-rust"},
    "tauri-plugin-notification": set(),
    "tauri-plugin-single-instance": {"deep-link"},
    "zbus-secret-service-keyring-store": {"crypto-rust"},
}


def verify_graph(output):
    rows = output.splitlines()
    if len(rows) != len(CALLERS) + 1:
        raise ValueError("Unexpected number of direct zbus callers")
    seen = set()
    for index, row in enumerate(rows):
        match = re.fullmatch(r"([01])([\w-]+) v(\d+\.\d+\.\d+)\|([\w,-]*)", row, re.ASCII)
        if not match:
            raise ValueError("Unexpected Cargo tree row")
        depth, name, version, flags = match.groups()
        features = set(flags.split(",")) if flags else set()
        if index == 0:
            if depth != "0" or name != "zbus":
                raise ValueError("Expected a single zbus root")
            release = tuple(map(int, version.split(".")))
            if release[0] != 5 or release < (5, 19, 2):
                raise ValueError("Review the zbus compatibility baseline")
            if not {"async-io", "blocking-api"} <= features:
                raise ValueError("Missing zbus runtime features")
        else:
            if depth != "1" or name in seen or name not in CALLERS:
                raise ValueError("Unexpected direct zbus caller")
            if not CALLERS[name] <= features:
                raise ValueError(f"Missing required features for {name}")
            seen.add(name)


def check_graph(edges):
    tree = subprocess.run(
        [
            "cargo", "tree", "--frozen", "--color", "never", "-p", "duskcue-desktop",
            "--edges", edges, "--invert", "zbus", "--prefix", "depth", "--depth", "1",
            "--format", "{p}|{f}",
        ],
        check=True, stdout=subprocess.PIPE, encoding="utf-8",
    )
    verify_graph(tree.stdout)
    print(f"Verified desktop zbus graph ({edges})\n{tree.stdout}", flush=True)


if __name__ == "__main__":
    check_graph("normal,build")
    check_graph("normal,build,dev")
