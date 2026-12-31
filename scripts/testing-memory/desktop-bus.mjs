// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { createHash } from 'node:crypto';
import { lstat, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { hashFile } from '../qualification/source.mjs';

const desktop = 'clients/desktop/src-tauri';
const inputs = [
    'Cargo.toml', 'Cargo.lock', 'server/Cargo.toml', 'server/build.rs', 'server/src/main.rs',
    'crates/db/Cargo.toml', 'crates/db/src/lib.rs', 'crates/types/Cargo.toml', 'vendor/plist-1.9.0/Cargo.toml',
    desktop + '/src/desktop_display_tests/layout.ui',
    ...['Cargo.toml', 'build.rs', 'tauri.conf.json', 'capabilities/default.json',
        'icons/icon.png', 'icons/32x32.png', 'icons/64x64.png', 'icons/128x128.png',
        'icons/128x128@2x.png', 'icons/icon.icns', 'icons/icon.ico'].map((name) => desktop + '/' + name),
    'docker/desktop-bus/Dockerfile', 'docker/desktop-bus/session.py', 'docker/desktop-bus/notifications.py',
    'docker/desktop-bus/display.py', 'docker/desktop-bus/indicator.py',
    'docker/desktop-bus/build/check_graph.py', 'docker/desktop-bus/build/test_check_graph.py',
    'scripts/testing-memory/desktop-bus.mjs', 'scripts/testing-memory/qualify-desktop-bus.mjs',
];

export async function desktopSources(root) {
    const paths = [...inputs];
    async function requireDirectory(directory) {
        if (!(await lstat(join(root, directory))).isDirectory()) throw new Error('Invalid desktop source directory.');
    }
    async function collect(directory) {
        await requireDirectory(directory);
        for (const entry of await readdir(join(root, directory), { withFileTypes: true })) {
            const path = directory + '/' + entry.name;
            if (entry.isDirectory()) await collect(path);
            else if (entry.isFile() && entry.name.endsWith('.rs')) paths.push(path);
            else if (entry.isSymbolicLink()) throw new Error('Unexpected desktop source link.');
        }
    }
    for (const path of [desktop + '/src', 'crates/types/src', 'vendor/plist-1.9.0/src']) await collect(path);
    const files = [];
    for (const path of paths.sort()) {
        const parts = path.split('/');
        for (let i = 1; i < parts.length; ++i) {
            await requireDirectory(parts.slice(0, i).join('/'));
        }
        const info = await lstat(join(root, path));
        if (!info.isFile() || info.size > 4194304) throw new Error('Invalid desktop source file.');
        files.push({ path, sha256: await hashFile(join(root, path)) });
    }
    return { files, sha256: createHash('sha256').update(JSON.stringify(files)).digest('hex') };
}

export function desktopImage(image, digest) {
    const cmd = ['timeout', '--kill-after=4s', '105s', 'xvfb-run', '-a', 'python3', '-B', '-u', '/opt/session.py'];
    if (!/^sha256:[0-9a-f]{64}$/.test(image.Id) || image.Architecture !== 'amd64' || image.Os !== 'linux'
        || !/^[0-9a-f]{64}$/.test(digest) || image.Config?.Labels?.['duskcue.desktop-bus.source'] !== digest
        || image.Config.Volumes || image.Config.Entrypoint || image.Config.User !== '65532:65532'
        || JSON.stringify(image.Config.Cmd) !== JSON.stringify(cmd)) {
        throw new Error('Unexpected desktop test image identity.');
    }
    return image.Id;
}

const phases = [
    'executor-teardown',
    'display-unavailable', 'cold-loss',
    'x11-layout', 'x11-shell', 'wayland-layout', 'wayland-shell',
    'keyring', 'notifications', 'single-instance', 'service-loss', 'bus-loss',
];

export function desktopProof(execution, state) {
    const markers = execution.stdout.split(/\r?\n/).filter((line) => line.startsWith('PASS '));
    if (execution.code !== 0 || execution.signal || state.running || state.status !== 'exited'
        || state.exitCode !== 0 || state.oomKilled || markers.length !== phases.length
        || phases.some((name, i) => markers[i] !== 'PASS ' + name)) {
        throw new Error('Incomplete desktop D-Bus qualification. Check the bounded runtime log.');
    }
    return [...phases];
}
