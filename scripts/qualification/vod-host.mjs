// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { cpus } from 'node:os';

export function hostTicks(processors) {
    if (processors.length === 0) return null;
    let idle = 0;
    let total = 0;
    for (const { times } of processors) {
        idle += times.idle;
        total += times.user + times.nice + times.sys + times.idle + times.irq;
    }
    return { idle, total, count: processors.length };
}

export function busyPercent(before, after) {
    if (!before || !after || before.count !== after.count) return null;
    const elapsed = after.total - before.total;
    const idle = after.idle - before.idle;
    if (!Number.isFinite(elapsed) || !Number.isFinite(idle) || elapsed <= 0 || idle < 0 || idle > elapsed) return null;
    return Math.round(100 * (elapsed - idle) / elapsed);
}

export async function withHostSamples(result, name, execute) {
    if (!['commands', 'configuration', 'retention'].includes(name)) return execute();
    const samples = [];
    result.hostCpu ??= {};
    result.hostCpu[name] = samples;
    let previous;
    function sample() {
        if (samples.length >= 1800) return;
        let current;
        try { current = hostTicks(cpus()); } catch { current = null; }
        const busy = busyPercent(previous, current);
        if (previous !== undefined) samples.push([Date.now(), busy]);
        previous = current;
    }
    sample();
    const timer = setInterval(sample, 1000);
    try {
        return await execute();
    } finally {
        clearInterval(timer);
    }
}
