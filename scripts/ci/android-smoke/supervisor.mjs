// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { runBounded } from '../../qualification/commands.mjs';
import { observeDevice, serial } from './device.mjs';
import { evidence } from './evidence.mjs';

export const limits = Object.freeze({
    total: 900000, build: 720000, startup: 120000, result: 60000,
    sample: 15000, heartbeat: 30000, output: 16777216,
});

export async function supervise(signal, report, { run = runBounded, observe = observeDevice, budget = limits } = {}) {
    const started = performance.now();
    const stop = new AbortController();
    const probes = new AbortController();
    const abortSignal = AbortSignal.any([signal, stop.signal]);
    let stage = 'build';
    let phase = 'build';
    let deadline = started + budget.build;
    let timer;
    let failure;
    let probe;
    let sample;
    const elapsed = () => Math.floor(performance.now() - started);
    const record = (event) => report({ event, stage, elapsedMs: elapsed() });

    function fail(reason) {
        if (failure) return;
        failure = reason;
        stop.abort();
    }

    function check() {
        if (performance.now() >= deadline) fail(phase + '-timeout');
    }

    function arm(next, duration) {
        clearTimeout(timer);
        phase = next;
        deadline = Math.min(started + budget.total, performance.now() + duration);
        timer = setTimeout(() => fail(phase + '-timeout'), Math.ceil(deadline - performance.now()));
    }

    const trace = evidence((name) => {
        check();
        if (failure) return;
        stage = name;
        if (name === 'install') {
            arm('startup', budget.startup);
            sample = setTimeout(inspect, budget.sample);
        }
        if (name === 'attached') arm('result', budget.result);
        record('progress');
    });

    arm('build', budget.build);
    const heartbeat = setInterval(() => record('waiting'), budget.heartbeat);
    function inspect() {
        if (phase !== 'startup' || abortSignal.aborted) return;
        probe = observe(AbortSignal.any([abortSignal, probes.signal]))
            .then((state) => {
                if (!probes.signal.aborted) record(state === 'app-running' ? 'app-running' : 'app-absent');
            }, () => {
                if (!probes.signal.aborted) record('device-unconfirmed');
            });
    }

    record('start');
    try {
        const result = await run('flutter', [
            'test', 'integration_test/app_smoke_test.dart', '--flavor', 'production',
            '-d', serial, '--verbose', '--reporter', 'json',
        ], {
            timeoutMs: budget.total, bytes: budget.output, captureBytes: 1, abortSignal,
            env: { ...process.env, NO_COLOR: '1', TERM: 'dumb' },
            onChunk: trace.consume,
        });
        check();
        if (result.code !== 0 || result.signal !== null) fail('flutter-exit');
        if (!trace.verified()) fail('missing-or-failed-test');
    } catch (error) {
        fail(error?.commandKind === 'output' ? 'output-limit' : 'flutter-interrupted');
    } finally {
        clearTimeout(timer);
        clearTimeout(sample);
        clearInterval(heartbeat);
        probes.abort();
        await probe;
    }
    if (signal.aborted) fail('cancelled');
    record(failure ?? 'complete');
    return !failure;
}
