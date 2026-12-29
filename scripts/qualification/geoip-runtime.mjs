// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { join } from 'node:path';

const required = [
    'city_lookup_preserves_ipv4_ipv6_and_absence',
    'city_decoder_observes_string_budget_after_structural_verification',
    'invalid_candidates_preserve_disk_and_active_reader',
    'publication_keeps_in_flight_readers_and_survives_restart',
    'abandoned_work_and_failed_rename_leave_previous_generation_intact',
    'corrupt_or_trailing_data_after_city_is_rejected',
    'only_one_https_storage_redirect_is_allowed',
];

export function verifyGeoIpRun(execution, state) {
    const summary = /^test result: ok\. (\d+) passed; 0 failed; 0 ignored;/m.exec(execution.stdout);
    const tests = Number(summary?.[1]);
    const passed = execution.code === 0 && !execution.signal && state.exitCode === 0 && state.oomKilled === false
        && tests >= required.length && required.every((name) => execution.stdout.includes(`::${name} ... ok`));
    if (!passed) throw new Error('Managed Linux GeoIP tests failed or evidence was incomplete.');
    return { passed, tests };
}

export async function runGeoIpRuntime({ ownership, image, directory, reserve }) {
    await reserve.admit();
    const container = await ownership.create(image, ['geoip', '--test-threads=1'], {
        entrypoint: '/qualification/evidence/vod-lib-tests',
        memory: 4294967296, pids: 256, network: 'none',
        user: '65532:65532', readOnly: true, noHealthcheck: true,
        tmpfs: {
            '/tmp': 'rw,nosuid,nodev,noexec,size=33554432,uid=65532,gid=65532,mode=1770',
            '/data': 'rw,nosuid,nodev,noexec,size=16777216,uid=65532,gid=65532,mode=1770',
            '/cache': 'rw,nosuid,nodev,noexec,size=16777216,uid=65532,gid=65532,mode=1770',
        },
    });
    const execution = await ownership.start(container, {
        log: join(directory, 'geoip.log'), bytes: 1048576, timeoutMs: 120000, abortSignal: reserve.signal,
    });
    const { state } = await ownership.inspect(container);
    await ownership.remove(container);
    return verifyGeoIpRun(execution, state);
}
