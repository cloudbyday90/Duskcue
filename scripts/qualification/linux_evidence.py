# Duskcue — Self-hosted media streaming server
# Copyright (C) 2026-2026 Duskcue Contributors
# Licensed under AGPL-3.0. See LICENSE for details.

import argparse
import hashlib
import json
import lzma
import os
from pathlib import Path
import re
import stat
import tempfile

BINARIES = {"libTest": "duskcue-lib-tests", "stopContract": "playback-stop-contract"}
MACHINES = {"amd64": 62, "arm64": 183}
CHUNK = 64 * 1024
MAX_BINARY = 2 * 1024**3


def require(condition, message):
    if not condition:
        raise ValueError(message)


def directory(path):
    require(stat.S_ISDIR(path.lstat().st_mode), "Expected a regular evidence directory")


def regular(path, maximum):
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_size <= maximum, "Invalid evidence file")
    return info.st_size


def metadata(path, kind, arch, commit):
    regular(path, 4 * 1024**2)
    data = json.loads(path.read_bytes())
    require(data["kind"] == kind and data["version"] == 1 and data["architecture"] == arch
            and data["source"]["commit"] == commit, "Wrong qualification identity")
    return data


def identities(root, arch, commit):
    require(re.fullmatch("[0-9a-f]{40}", commit), "Invalid source commit")
    result = metadata(root / "result.json", "duskcue-linux-qualification", arch, commit)
    build = metadata(root / "build/artifact-manifest.json", "duskcue-linux-test-artifacts", arch, commit)
    require(result["status"] in ("passed", "failed") and result["finishedAt"]
            and build["status"] == "passed" and result["source"] == build["source"]
            and result["artifacts"] == build["artifacts"], "Incomplete or inconsistent evidence")
    hashes = {}
    for key, name in BINARIES.items():
        record = result["artifacts"][key]
        require(record["path"] == "build/" + name and re.fullmatch("[0-9a-f]{64}", record["sha256"]),
                "Invalid test binary identity")
        hashes[name] = record["sha256"]
    return hashes


def compress(source, target, arch):
    size = regular(source, MAX_BINARY)
    filters = [{"id": lzma.FILTER_X86}] if arch == "amd64" else []
    filters.append({"id": lzma.FILTER_LZMA2, "preset": 4})
    with source.open("rb") as reader, lzma.open(target, "xb", filters=filters) as writer:
        while block := reader.read(CHUNK):
            writer.write(block)
    return size


def decode(path, arch, expected, writer=None):
    regular(path, MAX_BINARY)
    decoder = lzma.LZMADecompressor(format=lzma.FORMAT_XZ, memlimit=16 * 1024**2)
    digest = hashlib.sha256()
    header = bytearray()
    size = 0
    with path.open("rb") as reader:
        while not decoder.eof:
            data = b""
            if decoder.needs_input:
                data = reader.read(CHUNK)
                require(data, "Truncated evidence stream")
            block = decoder.decompress(data, max_length=CHUNK)
            size += len(block)
            require(size <= MAX_BINARY, "Oversized test binary")
            header.extend(block[:64 - len(header)])
            digest.update(block)
            if writer is not None:
                writer.write(block)
        require(not decoder.unused_data and not reader.read(1), "Trailing evidence data")
    require(len(header) == 64 and header[:7] == b"\x7fELF\x02\x01\x01"
            and int.from_bytes(header[18:20], "little") == MACHINES[arch], "Wrong ELF architecture")
    require(digest.hexdigest() == expected, "Test binary digest mismatch")
    return size


def link_diagnostics(source, destination, build):
    destination.mkdir(mode=0o700)
    for entry in source.iterdir():
        if source == build and entry.name in BINARIES.values():
            continue
        target = destination / entry.name
        mode = entry.lstat().st_mode
        if stat.S_ISDIR(mode):
            link_diagnostics(entry, target, build)
        else:
            require(stat.S_ISREG(mode), "Unexpected evidence link or special file")
            os.link(entry, target, follow_symlinks=False)


def pack(root, stage, arch, commit):
    directory(root)
    build = root / "build"
    directory(build)
    require(not stage.resolve().is_relative_to(root.resolve()), "Stage must be outside evidence")
    hashes = identities(root, arch, commit)
    link_diagnostics(root, stage, build)
    for name, expected in hashes.items():
        packed = stage / "build" / (name + ".xz")
        size = compress(build / name, packed, arch)
        require(decode(packed, arch, expected) == size, "Test binary size mismatch")


def restore(root, arch, commit):
    directory(root)
    build = root / "build"
    directory(build)
    names = {entry.name for entry in build.iterdir()}
    if not any(name + ".xz" in names for name in BINARIES.values()):
        require(all(name in names for name in BINARIES.values()), "Missing test binaries")
        return
    hashes = identities(root, arch, commit)
    require(all(name not in names and name + ".xz" in names for name in hashes),
            "Expected exactly one packed binary pair")
    with tempfile.TemporaryDirectory(dir=build) as temp:
        for name, expected in hashes.items():
            with (Path(temp) / name).open("xb") as writer:
                decode(build / (name + ".xz"), arch, expected, writer)
        for name in hashes:
            os.link(Path(temp) / name, build / name)
        for name in hashes:
            (build / (name + ".xz")).unlink()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["pack", "restore"])
    parser.add_argument("root", type=Path)
    parser.add_argument("architecture", choices=MACHINES)
    parser.add_argument("commit")
    parser.add_argument("--stage", type=Path)
    args = parser.parse_args()
    if args.action == "pack" and args.stage:
        pack(args.root, args.stage, args.architecture, args.commit)
    elif args.action == "restore" and not args.stage:
        restore(args.root, args.architecture, args.commit)
    else:
        parser.error("--stage is required only for pack")
