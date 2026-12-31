// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';
import test from 'node:test';
import { runBounded } from '../../qualification/commands.mjs';
import { gone, observeDevice, preflight, serial } from './device.mjs';
import { evidence } from './evidence.mjs';
import { limits, supervise } from './supervisor.mjs';

const start = { type: 'testStart', test: { name: 'starts at server selection', id: 7 } };
const finish = { type: 'testDone', testID: 7, result: 'success', skipped: false, hidden: false };
const done = { type: 'done', success: true };
const install = '[  +23 ms] Installing build/app/outputs/flutter-apk/app-production-debug.apk...';
const launch = '[        ] Waiting for VM Service port to be available...';
const attached = '[   +1 ms] test 0: connected to test device, now awaiting test result';
const boot = [install, launch, attached];
const events = [...boot, start, finish, done];
const bytes = (lines) => Buffer.from(lines.map((v) => typeof v === 'string' ? v : JSON.stringify(v)).join('\n') + '\n');
const result = (stdout, code = 0) => ({ stdout, code, stderr: '', signal: null });

test('SDK milestones and JSON survive split chunks without printing raw traces or test messages', () => {
    const seen = [];
    const trace = evidence((stage) => seen.push(stage));
    const output = bytes([
        'x'.repeat(140000), '::error::private', 'test 0: starting test device', install, install,
        install + ' (completed in 653ms)', 'executing: /sdk/adb -s emulator-5554 shell am start secret', launch,
        'Forwarded host port 23456 to device port 12345 for VM Service',
        'test 0: Starting Dart Development Service', 'VM Service uri is available at http://private.invalid/secret',
        'test 0: Connecting to vm service',
        'test 0: Finding the correct isolate with the integration test service extension',
        attached, { ...finish, hidden: true, testID: 1 }, start, { type: 'print', message: 'secret' }, finish, done,
    ]);
    trace.consume(bytes([{ type: 'error' }]), 'stderr');
    for (let i = 0; i < output.length; i += 13) trace.consume(output.subarray(i, i + 13), 'stdout');
    assert.equal(trace.verified(), true);
    assert.deepEqual(seen, ['device', 'install', 'install-returned', 'launch-request', 'launch', 'forwarded',
        'discovery', 'connecting', 'extension', 'attached', 'assertions', 'passed', 'suite']);
});

test('rejects missing, ambiguous, hidden, skipped, failed or mismatched evidence', () => {
    for (const lines of [
        [start, finish, done], [install, launch, start, finish, done], [start, ...boot, finish, done],
        [...boot, finish, done], [...boot, start, finish], [...boot, start, start, finish, done],
        [...boot, start, done, finish], [...events, done], [...events, { type: 'error' }],
        [...boot, start, finish, { ...done, success: false }],
        [...boot, { ...start, test: { id: 7, name: 'other' } }, finish, done],
        ...[{ skipped: true }, { hidden: true }, { result: 'failure' }, { testID: 8 }].map((bad) =>
            [...boot, start, { ...finish, ...bad }, done]),
    ]) {
        const trace = evidence(() => {});
        trace.consume(bytes(lines), 'stdout');
        assert.equal(trace.verified(), false);
    }
});

test('preflight binds SDK, ABI, boot and process checks to the one emulator', async () => {
    const replies = ['device', '1', '36', 'x86_64', ''];
    for (const index of [-1, 0, 1, 2, 3, 4]) {
        let n = 0;
        const execution = preflight(undefined, async (args) => {
            assert.deepEqual(args.slice(0, 2), ['-s', 'emulator-5554']);
            const i = n++;
            return i === index ? result('123') : result(replies[i], i === 4 ? 1 : 0);
        });
        if (index === -1) await execution;
        else await assert.rejects(execution);
    }
    assert.equal(await observeDevice(undefined, async () => result('123\n')), 'app-running');
    await assert.rejects(observeDevice(undefined, async () => result('unavailable', 1)));
});

test('disappearance requires trusted inventory and both emulator ports closed', async () => {
    const inventory = (text = '') => async () => result('List of devices attached\n' + text);
    assert.equal(await gone(undefined, inventory(serial + '\toffline\n'), async () => true), false);
    for (const busy of [5554, 5555]) assert.equal(await gone(undefined, inventory(), async (p) => p !== busy), false);
    assert.equal(await gone(undefined, inventory('other\tdevice\n'), async () => true), true);
    await assert.rejects(gone(undefined, async () => result(''), async () => true));
});

test('one real production command and a successful exit are both required', async () => {
    for (const [code, raw, pass] of [[0, events, true], [1, events, false], [0, [], false]]) {
        let calls = 0;
        const run = async (program, args, options) => {
            calls++;
            assert.equal(program, 'flutter');
            assert.deepEqual(args, ['test', 'integration_test/app_smoke_test.dart', '--flavor', 'production', '-d', 'emulator-5554', '--verbose', '--reporter', 'json']);
            assert.equal(options.bytes, 16777216);
            assert.equal(options.timeoutMs, 900000);
            options.onChunk(bytes(raw), 'stdout');
            return result('', code);
        };
        assert.equal(await supervise(new AbortController().signal, () => {}, { run }), pass);
        assert.equal(calls, 1);
    }
});

test('stalls expire in each phase despite duplicate markers, chatter and a late successful exit', async () => {
    for (const [prefix, reason] of [[[], 'build-timeout'], [[install], 'startup-timeout'], [boot, 'result-timeout']]) {
        const records = [];
        let joined = false;
        let calls = 0;
        const budget = { ...limits, build: 100, startup: 100, result: 100, sample: 10, heartbeat: 20 };
        const run = async (_program, _args, { onChunk, abortSignal }) => {
            calls++;
            onChunk(bytes(prefix), 'stdout');
            const chatter = setInterval(() => onChunk(bytes([...prefix, '::error::secret']), 'stdout'), 5);
            try {
                await pause(1000, undefined, { signal: abortSignal });
            } catch {
                await pause(10);
                onChunk(bytes(events), 'stdout');
                joined = true;
            } finally { clearInterval(chatter); }
            return result('');
        };
        const observe = async () => { throw new Error('secret'); };
        assert.equal(await supervise(new AbortController().signal, (r) => records.push(r), { budget, run, observe }), false);
        assert.equal(calls, 1);
        assert.equal(joined, true);
        assert.equal(records.at(-1).event, reason);
        assert.ok(records.at(-1).elapsedMs < 900);
        assert.ok(!JSON.stringify(records).includes('secret'));
        if (reason === 'startup-timeout') assert.ok(records.some((r) => r.event === 'device-unconfirmed'));
    }
});

test('real output overflow and cancellation cannot publish a successful test', async () => {
    for (const overflow of [true, false]) {
        const controller = new AbortController();
        const records = [];
        const run = (_program, _args, options) => {
            if (!overflow) controller.abort();
            return runBounded(process.execPath, ['--max-old-space-size=16', '-e', 'process.stdout.write("secret".repeat(2000))'], options);
        };
        assert.equal(await supervise(controller.signal, (r) => records.push(r), { budget: { ...limits, output: 1024 }, run }), false);
        assert.equal(records.at(-1).event, overflow ? 'output-limit' : 'flutter-interrupted');
        assert.ok(!JSON.stringify(records).includes('secret'));
    }
});

test('Linux owns a stalled Flutter process and its pipe-holding descendant through termination', { skip: process.platform !== 'linux' }, async () => {
    const source = 'import {spawn} from "node:child_process";spawn(process.execPath,["--max-old-space-size=16","-e","process.on(\\"SIGTERM\\",()=>{});setInterval(()=>{},1000)"],{stdio:["ignore",1,2]});console.log(' + JSON.stringify(install) + ');process.exit(0)';
    const run = (_program, _args, options) => runBounded(process.execPath, ['--max-old-space-size=16', '--input-type=module', '-e', source], options);
    const records = [];
    assert.equal(await supervise(new AbortController().signal, (r) => records.push(r), {
        run, budget: { ...limits, startup: 250, total: 5000 },
    }), false);
    assert.equal(records.at(-1).event, 'startup-timeout');
    assert.ok(records.at(-1).elapsedMs < 5000);
});

test('workflow still runs one pinned real emulator with mandatory shutdown and independent packaging', async () => {
    const workflow = await readFile(new URL('../../../.github/workflows/client-packaging.yml', import.meta.url), 'utf8');
    assert.equal(workflow.match(/android-smoke\/main\.mjs test/g)?.length, 1);
    assert.equal(workflow.match(/scripts\/ci\/android-smoke\/\*\*/g)?.length, 2);
    assert.match(workflow, /timeout-minutes: 25\s+uses: ReactiveCircus\/android-emulator-runner@[a-f0-9]{40}/);
    assert.match(workflow, /api-level: 36\s+target: google_apis\s+arch: x86_64\s+cores: 2\s+ram-size: 2560M\s+emulator-port: 5554/);
    assert.match(workflow, /always\(\) && steps\.android_smoke\.outcome[\s\S]+main\.mjs shutdown[\s\S]+build apk --debug[\s\S]+build apk --release/);
});
