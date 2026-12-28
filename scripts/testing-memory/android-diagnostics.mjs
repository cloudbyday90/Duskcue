// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
function summarize(name, value) {
    const count = (pattern) => (value.match(pattern) ?? []).length;
    if (name === 'logcat') return {
        lines: count(/\n/g), fatal: count(/FATAL EXCEPTION/g), unresponsive: count(/ANR in /g),
    };
    return { crash: count(/\(CRASH(?:_NATIVE)?\)/g), unresponsive: count(/\(ANR\)/g),
        lowMemory: count(/\(LOW_MEMORY\)/g), userRequested: count(/\(USER_REQUESTED\)/g) };
}

export async function captureAndroidFailure(owner, directory, fixture) {
    const result = {};
    const deadline = Math.min(fixture.native_deadline ?? Infinity, Date.now() + 10000);
    for (const [name, args] of [
        ['logcat', ['logcat', '-d', '-v', 'threadtime', '-t', '200']],
        ['appExit', ['shell', 'dumpsys', 'activity', 'exit-info', 'com.duskcue.mobile.qualification']],
    ]) {
        try {
            const remaining = deadline - Date.now();
            if (remaining <= 0) throw new Error('Diagnostic deadline expired.');
            result[name] = summarize(name, await owner.command(args, { timeoutMs: Math.min(5000, remaining), bytes: 65536 }));
        }
        catch { result[name] = 'Bounded diagnostic unavailable; no app-completion claim.'; }
    }
    await writeFile(join(directory, 'failure-diagnostics.json'), JSON.stringify(result, null, 2));
}
