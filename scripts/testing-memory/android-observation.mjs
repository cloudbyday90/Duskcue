// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { performance } from 'node:perf_hooks';

const phases = new Set(['stage', 'launch', 'before', 'vm', 'after', 'cleanup']);
const steps = new Set([
    'inputs', 'transfer', 'absent', 'reset', 'inventory', 'forward', 'activity', 'process',
    'boot', 'pid', 'command', 'start', 'mapping', 'logs', 'uri', 'getVM', 'getIsolate',
    'identity', 'evidence', 'driver', 'remove', 'listener',
]);
const reasons = new Set([
    'timeout', 'deadline', 'output', 'launch', 'interrupted', 'cancelled', 'exit', 'signal',
    'io', 'missing', 'mismatch', 'occupied', 'invalid', 'refused',
    'reset', 'connect', 'response', 'truncated',
]);

export function observationFailure(kind) {
    const reason = reasons.has(kind) ? kind : 'refused';
    return Object.assign(new Error('Android qualification step failed.'), { commandKind: reason });
}

export function androidObservation(budget, now = () => performance.now()) {
    const began = now();
    const durations = {};
    let first, cleanup, longest;
    const elapsed = (start) => Math.max(0, Math.min(1800000, Math.round(now() - start)));
    async function measure(phase, step, action, fallback = 'refused') {
        if (!phases.has(phase) || !steps.has(step)) throw new Error('Invalid Android observation.');
        const start = now();
        const leftMs = Math.max(0, Math.min(30000, budget.bootstrapDeadline - Date.now()));
        let reason;
        try {
            return await action();
        } catch (error) {
            const kind = phase !== 'cleanup' && budget.reason || error?.commandKind || fallback;
            reason = reasons.has(kind) ? kind : 'refused';
            throw observationFailure(reason);
        } finally {
            const ms = elapsed(start);
            durations[phase] = (durations[phase] ?? 0) + ms;
            const entry = { phase, step, ms, leftMs };
            if (phase !== 'cleanup' && phase !== 'stage' && (!longest || longest.ms < ms)) longest = entry;
            if (reason) {
                if (phase === 'cleanup') cleanup ??= { ...entry, reason };
                else first ??= { ...entry, reason };
            }
        }
    }
    return {
        measure,
        report: () => ({ elapsedMs: elapsed(began), durations, slowestBootstrap: longest, first, cleanup }),
    };
}
