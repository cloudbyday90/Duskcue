// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { join } from 'node:path';

export async function runOfflineLibrary({ ownership, image, directory, reserve }, suite) {
    const selector = { geoip: 'geoip', sqlite: 'domains::migration::' };
    if (!Object.hasOwn(selector, suite)) throw new Error('Unknown offline suite.');
    await reserve.admit();
    const container = await ownership.create(image, [selector[suite], '--test-threads=1'], {
        entrypoint: '/qualification/evidence/vod-lib-tests',
        memory: 4294967296, pids: 256, network: 'none',
        user: '65532:65532', readOnly: true, noHealthcheck: true,
        tmpfs: {
            '/tmp': 'rw,nosuid,nodev,noexec,size=33554432,uid=65532,gid=65532,mode=1770',
            '/data': 'rw,nosuid,nodev,noexec,size=16777216,uid=65532,gid=65532,mode=1770',
            '/cache': 'rw,nosuid,nodev,noexec,size=16777216,uid=65532,gid=65532,mode=1770',
        },
    });
    try {
        const execution = await ownership.start(container, {
            log: join(directory, suite + '.log'), bytes: 1048576, timeoutMs: 120000, abortSignal: reserve.signal,
        });
        const { state } = await ownership.inspect(container);
        return { execution, state };
    } finally {
        await ownership.remove(container);
    }
}
