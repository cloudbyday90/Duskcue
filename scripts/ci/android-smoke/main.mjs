// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { preflight, verifyShutdown } from './device.mjs';
import { supervise } from './supervisor.mjs';

const controller = new AbortController();
const cancel = () => controller.abort();
const report = (fields) => console.log('ANDROID_SMOKE ' + JSON.stringify(fields));

async function main() {
    if (process.platform !== 'linux' || process.argv.length !== 3) throw new Error('unsupported');
    if (process.argv[2] === 'shutdown') {
        await verifyShutdown(controller.signal);
        report({ event: 'shutdown-confirmed' });
        return;
    }
    if (process.argv[2] !== 'test') throw new Error('unsupported');
    await preflight(controller.signal);
    report({ event: 'device-ready', api: 36, abi: 'x86_64' });
    if (!await supervise(controller.signal, report)) process.exitCode = 1;
}

process.on('SIGINT', cancel);
process.on('SIGTERM', cancel);
try {
    await main();
} catch {
    report({ event: process.argv[2] === 'shutdown' ? 'shutdown-unconfirmed' : 'launch-unconfirmed' });
    process.exitCode = 1;
} finally {
    if (controller.signal.aborted) process.exitCode = 1;
    process.off('SIGINT', cancel);
    process.off('SIGTERM', cancel);
}
