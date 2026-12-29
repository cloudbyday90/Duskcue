// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { runOfflineLibrary } from './offline-library.mjs';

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

export async function runGeoIpRuntime(context) {
    const { execution, state } = await runOfflineLibrary(context, 'geoip');
    return verifyGeoIpRun(execution, state);
}
