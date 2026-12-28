// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { androidPackage, androidActivity, androidPid, androidProcessIdentity, androidPausedIsolate, androidCommandIdentity } from './android-vm-identity.mjs';
import { androidDebugForward } from './android-debug-forward.mjs';
import { androidObservation, observationFailure } from './android-observation.mjs';
import { ownAndroidAppLogs } from './android-app-logs.mjs';
import { androidVmRead } from './android-vm-probe.mjs';
import { listening } from './android-owner.mjs';

export async function bootstrapAndroidDriver(owner, { fixture, directory, port, budget, onPhase, observation = androidObservation(budget) }, { ownLogs = ownAndroidAppLogs, readVm = androidVmRead, isListening = listening } = {}) {
    const { measure } = observation;
    const command = (args) => owner.command(args, {
        timeoutMs: Math.min(5000, budget.remaining(true)), bytes: 65536, outputBudget: budget, abortSignal: budget.signal,
    });
    const forward = androidDebugForward(owner, port, directory, command, isListening, measure);
    let logs, identity, ready = false, abortReady, expectedIsolate;
    const readiness = { polls: 0, last: [] };
    const verify = async (phase) => {
        await measure(phase, 'boot', async () => {
            if (await command(['shell', 'cat', '/proc/sys/kernel/random/boot_id']) !== owner.bootId) throw observationFailure('mismatch');
        });
        const pid = await measure(phase, 'pid', async () => {
            const value = androidPid(await command(['shell', 'pidof', androidPackage]));
            if (identity && identity.pid !== value) throw observationFailure('mismatch');
            return value;
        }, 'invalid');
        await measure(phase, 'command', async () =>
            androidCommandIdentity(await command(['shell', 'run-as', androidPackage, 'cat', `/proc/${pid}/cmdline`])), 'mismatch');
        await measure(phase, 'start', async () => {
            const current = androidProcessIdentity(await command(['shell', 'run-as', androidPackage, 'cat', `/proc/${pid}/stat`]), pid);
            if (identity && identity.started !== current.started) throw observationFailure('mismatch');
            identity ||= current;
        }, 'invalid');
        await forward.verify(phase);
    };
    const close = async () => {
        const errors = [];
        if (logs) try { await measure('cleanup', 'logs', () => logs.close()); } catch (error) { errors.push(error); }
        try { await forward.close(); } catch (error) { errors.push(error); }
        if (errors.length) throw new AggregateError(errors, 'Owned Android driver bootstrap cleanup is unconfirmed.');
    };
    const saveReadiness = () => measure('vm', 'evidence', () =>
        writeFile(join(directory, 'vm-readiness.json'), JSON.stringify(readiness)), 'io');
    let writingReadiness = false;
    const pause = (phase, step) => measure(phase, step, () =>
        delay(Math.min(100, budget.remaining(true)), undefined, { signal: budget.signal }));
    const timer = setTimeout(() => { if (!ready) budget.fail(new Error('Android bootstrap exceeded thirty seconds.'), 'deadline'); }, budget.remaining(true));
    try {
        await measure('launch', 'absent', async () => {
            if (await command(['shell', `pidof ${androidPackage} || true`])) throw observationFailure('occupied');
        });
        await measure('launch', 'reset', () => command(['logcat', '-b', 'main', '-c']));
        await forward.open();
        await measure('launch', 'activity', () => command(['shell', 'am', 'start', '-a', 'android.intent.action.MAIN', '-c', 'android.intent.category.LAUNCHER',
            '-f', '0x20000000', '--ez', 'enable-dart-profiling', 'true', '--ez', 'enable-checked-mode', 'true',
            '--ez', 'verify-entry-points', 'true', '--ez', 'start-paused', 'true', '-n', androidActivity]));
        while (true) {
            const observed = await measure('launch', 'process', async () => {
                const value = await command(['shell', `pidof ${androidPackage} || true`]);
                return value && androidPid(value);
            }, 'invalid');
            if (observed) break;
            await pause('launch', 'process');
        }
        await verify('before');
        logs = await measure('vm', 'logs', () => ownLogs(owner, { pid: identity.pid, port, directory, fixture, budget, onPhase }));
        const uri = await measure('vm', 'uri', () => Promise.race([logs.ready, new Promise((_, reject) => {
            abortReady = () => reject(budget.failure || new Error('Android bootstrap was cancelled.'));
            if (budget.signal.aborted) abortReady();
            else budget.signal.addEventListener('abort', abortReady, { once: true });
        })]));
        let isolateId;
        while (true) {
            const vm = await measure('vm', 'getVM', () => readVm(uri, 'getVM', {}, budget));
            isolateId = await measure('vm', 'identity', () => {
                const candidate = androidPausedIsolate(vm);
                if (expectedIsolate && expectedIsolate !== candidate) throw observationFailure('mismatch');
                return candidate;
            }, 'invalid');
            readiness.polls++;
            if (isolateId) {
                expectedIsolate ||= isolateId;
                const isolate = await measure('vm', 'getIsolate', () => readVm(uri, 'getIsolate', { isolateId }, budget));
                const kind = isolate.pauseEvent?.kind;
                readiness.last.push({ isolateId, runnable: isolate.runnable === true, pause: ['None', 'PauseStart', 'Resume', 'PauseExit', 'PauseBreakpoint', 'PauseException'].includes(kind) ? kind : 'unexpected' });
                if (readiness.last.length > 8) readiness.last.shift();
                if (await measure('vm', 'identity', () => androidPausedIsolate(vm, isolate), 'invalid')) break;
            }
            await pause('vm', 'identity');
        }
        await verify('after');
        await measure('vm', 'evidence', () => writeFile(join(directory, 'bootstrap-identity.json'),
            JSON.stringify({ ...identity, port, bootId: owner.bootId, isolateId, paused: true })), 'io');
        writingReadiness = true;
        await saveReadiness();
        await measure('vm', 'identity', () => budget.remaining(true));
        ready = true;
        return { uri, logs, close };
    } catch (error) {
        const failures = [error];
        try { await close(); } catch (cleanup) { failures.push(cleanup); }
        if (!writingReadiness) try { await saveReadiness(); } catch (writeError) { failures.push(writeError); }
        if (failures.length > 1) throw new AggregateError(failures, 'Android bootstrap failed.');
        throw error;
    } finally {
        clearTimeout(timer);
        if (abortReady) budget.signal.removeEventListener('abort', abortReady);
    }
}
