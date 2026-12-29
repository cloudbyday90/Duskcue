// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { join } from 'node:path';
import { runBounded } from './commands.mjs';

const log = 'build/strict-clippy.log';
const jobs = 1;

export async function runServerLint(source, output, environment, run = runBounded) {
    try {
        const { code, signal } = await run('cargo', [
            'clippy', '-p', 'duskcue', '--all-targets', '--locked', '-j', String(jobs), '--', '-D', 'warnings',
        ], {
            cwd: source, env: environment, log: join(output, 'strict-clippy.log'),
            timeoutMs: 1800000, bytes: 33554432, forward: true,
        });
        return { passed: code === 0 && signal === null, exitCode: code, signal, jobs, log };
    } catch (error) {
        return { passed: false, jobs, log, error: error.message };
    }
}

export function strictLintPassed(lint) {
    return lint?.passed === true && lint.exitCode === 0 && lint.signal === null
        && lint.jobs === jobs && lint.log === log && !Object.hasOwn(lint, 'error');
}
