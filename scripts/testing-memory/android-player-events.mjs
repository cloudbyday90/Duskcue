// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

const scenarios = new Set(['baseline', 'cold-retain', 'cold-restore', 'corrupt-retain', 'corrupt-restore',
    'corrupt-refuse', 'lost-outcomes', 'worker-recovery', 'relay-boundary', 'relay-formats']);
const steps = new Set(['open', 'frame', 'pause', 'checkpoint', 'seek', 'tracks', 'configure', 'background',
    'resume', 'close', 'storage', 'recovery', 'reconcile']);
const requests = new Set(['context', 'files', 'prepare', 'start', 'status', 'operation', 'configuration',
    'renewal', 'progress', 'withdraw', 'command']);
const operations = new Map([
    ['attach', ['begin', 'ok', 'quarantined', 'detached']],
    ['initialize', ['begin', 'ok', 'failed']],
    ['seek', ['begin', 'ok', 'failed']],
    ['play', ['begin', 'ok', 'failed']],
    ['dispose', ['begin', 'ok', 'failed']],
    ['control', ['failed']],
    ['frameSample', ['ok']],
]);

function valid(operation, outcome, status) {
    if (requests.has(operation)) {
        return outcome === 'uncertain' && status === 0 || outcome === 'http'
            && status >= 100 && status <= 599 && (status < 200 || status >= 300);
    }
    return status === 0 && operations.get(operation)?.includes(outcome);
}

const leaseFlags = new Set([
    'lost', 'lease_idle', 'journal_idle', 'output_closed', 'quarantined', 'network_failed', 'network_idle',
    'cleanup_idle', 'sample_idle', 'checkpoint_idle', 'frames_seen', 'release_TIMEOUT', 'release_PAUSE',
    'release_REVOKE', 'release_DETACH', 'release_SESSION', 'release_FACADE', 'release_PLAYER',
]);

function leaseSummary(message) {
    const match = message.length <= 768 && message.match(/^Ambient renewal cleanup flags \{([a-zA-Z_: ,]+)\}$/);
    if (!match) return null;
    const flags = {};
    for (const field of match[1].split(', ')) {
        const pair = field.match(/^([a-zA-Z_]+): (true|false)$/);
        if (!pair || !leaseFlags.has(pair[1]) || Object.hasOwn(flags, pair[1])) return null;
        flags[pair[1]] = pair[2] === 'true';
    }
    return flags;
}

export function androidPlayerEvents(scenario) {
    const events = [];
    let lease;
    function observe(message) {
        if (scenario === 'ambient-renewal-loss' && message.startsWith('Ambient renewal cleanup flags ')) {
            lease ??= leaseSummary(message);
        }
        if (!message.startsWith('ANDROID_OBS ')) return;
        const fields = message.length <= 128 && message.match(
            /^ANDROID_OBS ([a-z-]+) ([1-9]\d?) ([a-z]+) ([a-zA-Z]+) ([a-z]+) (0|[1-9]\d?) (0|[1-9]\d{0,5}) (0|[1-5]\d\d)$/,
        );
        if (!fields || !scenarios.has(scenario) || fields[1] !== scenario || events.length >= 48
            || Number(fields[2]) !== events.length + 1 || !steps.has(fields[3]) || !valid(fields[4], fields[5], Number(fields[8]))
            || Number(fields[6]) > 64 || Number(fields[7]) > 240000) {
            throw new Error('Invalid Android playback observation.');
        }
        events.push([fields[3], fields[4], fields[5], Number(fields[6]), Number(fields[7]), Number(fields[8])]);
    }
    return {
        observe,
        summary: () => ({ lease, columns: ['step', 'operation', 'outcome', 'generation', 'elapsedMs', 'httpStatus'], events }),
    };
}
