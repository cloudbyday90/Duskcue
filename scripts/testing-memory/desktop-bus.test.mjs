// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { desktopImage, desktopProof, desktopSources } from './desktop-bus.mjs';
import { PRESETS } from './presets.mjs';

const phases = [
    'executor-teardown',
    'display-unavailable', 'cold-loss',
    'x11-layout', 'x11-shell', 'wayland-layout', 'wayland-shell',
    'keyring', 'notifications', 'single-instance', 'service-loss', 'bus-loss',
];
const proof = { code: 0, signal: null, stdout: phases.map((name) => 'PASS ' + name).join('\n') };
const exited = { status: 'exited', exitCode: 0, running: false, oomKilled: false };

test('desktop proof rejects missing, duplicated, reordered or spurious steps', () => {
    assert.deepEqual(desktopProof(proof, exited), phases);
    for (const phase of phases) {
        const stdout = proof.stdout.replace('PASS ' + phase, '');
        assert.throws(() => desktopProof({ ...proof, stdout }, exited));
    }
    for (const stdout of ['', proof.stdout.slice(0, -4), proof.stdout + '\nPASS keyring',
        proof.stdout.split('\n').reverse().join('\n'), proof.stdout.replace('PASS keyring', 'no PASS keyring')]) {
        assert.throws(() => desktopProof({ ...proof, stdout }, exited));
    }
});

test('desktop proof needs both a clean host exit and a confirmed clean container exit', () => {
    for (const state of [{ oomKilled: true }, { status: 'dead' }, { running: true }, { exitCode: 1 }]) {
        assert.throws(() => desktopProof(proof, { ...exited, ...state }));
    }
    assert.throws(() => desktopProof({ ...proof, code: 1 }, exited));
    assert.throws(() => desktopProof({ ...proof, signal: 'SIGTERM' }, exited));
});

test('only an immutable native Linux image with the expected source and no volumes is accepted', () => {
    const digest = '1'.repeat(64);
    const image = { Id: 'sha256:' + '2'.repeat(64), Architecture: 'amd64', Os: 'linux',
        Config: { Labels: { 'duskcue.desktop-bus.source': digest }, User: '65532:65532',
            Cmd: ['timeout', '--kill-after=4s', '105s', 'xvfb-run', '-a', 'python3', '-B', '-u', '/opt/session.py'] } };
    assert.equal(desktopImage(image, digest), image.Id);
    assert.throws(() => desktopImage(image, '3'.repeat(64)));
    for (const change of [{ Id: 'latest' }, { Architecture: 'arm64' }, { Os: 'windows' },
        { Config: { ...image.Config, Volumes: { '/tmp': {} } } },
        { Config: { ...image.Config, Entrypoint: ['/bin/sh'] } },
        { Config: { ...image.Config, User: 'root' } }, { Config: { ...image.Config, Cmd: [] } }]) {
        assert.throws(() => desktopImage({ ...image, ...change }, digest));
    }
});

test('guard owns the desktop build and only desktop inputs enter the snapshot', async () => {
    assert.equal(PRESETS['desktop-bus-linux'].policy, 'build');
    const { files } = await desktopSources(fileURLToPath(new URL('../../', import.meta.url)));
    const paths = files.map(({ path }) => path);
    assert.ok(paths.includes('Cargo.lock'));
    assert.ok(paths.includes('clients/desktop/src-tauri/src/desktop_bus_tests.rs'));
    assert.ok(paths.includes('clients/desktop/src-tauri/src/desktop_bus_tests/executor.rs'));
    assert.ok(paths.includes('clients/desktop/src-tauri/src/desktop_display_tests.rs'));
    assert.ok(paths.includes('clients/desktop/src-tauri/src/desktop_display_tests/layout.rs'));
    assert.ok(paths.includes('clients/desktop/src-tauri/src/desktop_display_tests/layout.ui'));
    assert.ok(paths.includes('docker/desktop-bus/display.py'));
    assert.ok(paths.includes('docker/desktop-bus/build/check_graph.py'));
    assert.ok(paths.includes('docker/desktop-bus/build/test_check_graph.py'));
    assert.ok(paths.includes('docker/desktop-bus/notifications.py'));
    assert.ok(paths.includes('docker/desktop-bus/indicator.py'));
    assert.ok(paths.includes('docker/desktop-bus/session.py'));
    assert.ok(paths.every((p) => !p.includes('..') && !/(^|\/)(\.|target\/|gen\/|node_modules\/)/.test(p)));
    assert.equal(new Set(paths).size, paths.length);
});
