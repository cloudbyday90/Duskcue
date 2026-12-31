// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { createConnection } from 'node:net';
import { setTimeout as pause } from 'node:timers/promises';
import { runBounded } from '../../qualification/commands.mjs';

export const serial = 'emulator-5554';

async function adb(args, signal) {
    const result = await runBounded('adb', args, { timeoutMs: 5000, bytes: 16384, abortSignal: signal });
    if (result.signal !== null) throw new Error('device');
    return result;
}

export async function observeDevice(signal, run = adb) {
    const result = await run(['-s', serial, 'shell', 'pidof', 'com.duskcue.mobile'], signal);
    if (result.code === 1 && !result.stdout.trim() && !result.stderr.trim()) return 'app-absent';
    if (result.code === 0 && /^[1-9]\d*$/.test(result.stdout.trim())) return 'app-running';
    throw new Error('device');
}

export async function preflight(signal, run = adb) {
    for (const [args, expected] of [
        [['get-state'], 'device'],
        [['shell', 'getprop', 'sys.boot_completed'], '1'],
        [['shell', 'getprop', 'ro.build.version.sdk'], '36'],
        [['shell', 'getprop', 'ro.product.cpu.abi'], 'x86_64'],
    ]) {
        const result = await run(['-s', serial, ...args], signal);
        if (result.code !== 0 || result.stdout.trim() !== expected) throw new Error('preflight');
    }
    if (await observeDevice(signal, run) !== 'app-absent') throw new Error('preflight');
}

function closed(port) {
    return new Promise((resolve) => {
        const socket = createConnection({ host: '127.0.0.1', port });
        let refused = false;
        socket.once('error', (error) => { refused = error.code === 'ECONNREFUSED'; });
        socket.once('close', () => resolve(refused));
        socket.once('connect', () => socket.destroy());
        socket.setTimeout(500, () => socket.destroy());
    });
}

export async function gone(signal, run = adb, portClosed = closed) {
    const { code, stdout } = await run(['devices'], signal);
    const [header, ...devices] = stdout.trim().split(/\r?\n/);
    if (code !== 0 || header.trim() !== 'List of devices attached') throw new Error('inventory');
    if (devices.some((entry) => entry.split(/\s+/)[0] === serial)) return false;
    return await portClosed(5554) && await portClosed(5555);
}

export async function verifyShutdown(signal) {
    const deadline = performance.now() + 20000;
    while (performance.now() < deadline) {
        if (await gone(signal) && performance.now() <= deadline) return;
        await pause(500, undefined, { signal });
    }
    throw new Error('shutdown');
}
