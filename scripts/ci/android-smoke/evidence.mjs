// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { stripVTControlCharacters } from 'node:util';

const stages = [
    ['device', /^test \d+: starting test device$/],
    ['install', /^Installing (?:APK\.|.*app-production-debug\.apk\.\.\.)/],
    ['install-returned', /^Installing .*app-production-debug\.apk\.\.\. \(completed in /],
    ['launch-request', /^executing: .*adb -s emulator-5554 shell am start /],
    ['launch', /^Waiting for VM Service port to be available/],
    ['forwarded', /^Forwarded host port \d+ to device port \d+ for /],
    ['discovery', /^test \d+: Starting Dart Development Service$/],
    ['connecting', /^test \d+: Connecting to vm service$/],
    ['extension', /^test \d+: Finding the correct isolate with the integration test service extension$/],
    ['attached', /^test \d+: connected to test device, now awaiting test result$/],
];
const maximumLine = 128 * 1024;

export function evidence(report) {
    let tail = '';
    let overflow = false;
    let latest = -1;
    let id;
    let passed = false;
    let complete = false;
    let invalid = false;
    const seen = new Set();

    function mark(stage) {
        if (seen.has(stage)) return;
        seen.add(stage);
        report(stage);
    }

    function event(value) {
        if (value?.type === 'error') invalid = true;
        if (value?.type === 'testStart' && value.test?.name === 'starts at server selection') {
            if (!seen.has('attached') || id !== undefined || complete || !Number.isSafeInteger(value.test.id) || value.test.id < 0) invalid = true;
            id = value.test.id;
            mark('assertions');
        }
        if (value?.type === 'testDone') {
            if (id !== undefined && value.testID === id) {
                if (passed || complete || value.hidden !== false || value.skipped !== false || value.result !== 'success') invalid = true;
                passed = !invalid;
                if (passed) mark('passed');
            } else if (value.hidden !== true) invalid = true;
        }
        if (value?.type === 'done') {
            if (complete || !passed || value.success !== true) invalid = true;
            complete = true;
            if (!invalid) mark('suite');
        }
    }

    function line(text) {
        const message = stripVTControlCharacters(text).trim();
        if (message.startsWith('{')) {
            let value;
            try { value = JSON.parse(message); } catch { return; }
            event(value);
            return;
        }
        const trace = message.replace(/^\[\s*(?:\+\d+ ms)?\s*\]\s*/, '');
        for (const [index, [stage, expression]] of stages.entries()) {
            if (index > latest && expression.test(trace)) {
                latest = index;
                mark(stage);
                return;
            }
        }
    }

    function consume(chunk, channel) {
        if (channel !== 'stdout') return;
        for (let offset = 0; offset < chunk.length;) {
            const end = chunk.indexOf(10, offset);
            const until = end < 0 ? chunk.length : end;
            if (tail.length + until - offset > maximumLine) overflow = true;
            if (!overflow) tail += chunk.toString('latin1', offset, until);
            if (end < 0) break;
            if (!overflow) line(tail);
            tail = '';
            overflow = false;
            offset = end + 1;
        }
    }

    return {
        consume,
        verified() {
            return seen.has('install') && seen.has('launch') && seen.has('attached')
                && passed && complete && !invalid;
        },
    };
}
