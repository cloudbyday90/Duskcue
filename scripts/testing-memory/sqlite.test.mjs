// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, workloadEnvironment } from './presets.mjs';
import { parseRecoveryInvocation } from './playback-recovery-inputs.mjs';
import { runSqliteRuntime, verifySqliteRun } from '../qualification/sqlite-runtime.mjs';

const image = 'sha256:' + 'a'.repeat(64);
const state = { status: 'exited', running: false, exitCode: 0, oomKilled: false };
const lines = [
    'plex_database_tests::plex_reader_uses_qualified_sqlite_and_refuses_writes',
    'plex_database_tests::plex_reader_observes_committed_wal_without_dirty_reads',
    'plex_database_tests::plex_reader_never_creates_missing_input',
    'plex_database_tests::plex_reader_rejects_incomplete_schema_and_invalid_account_columns',
    'plex_database_tests::plex_reader_rejects_truncated_database_as_migr_005',
    'tests::plex_sqlite_extraction_reads_users_watch_state_and_secondary_guids',
    'tests::plex_database_file_validator_rejects_non_sqlite_file',
].map((name) => 'test domains::migration::service::' + name + ' ... ok');
const summary = 'test result: ok. 7 passed; 0 failed; 0 ignored; 0 measured;';
const success = { code: 0, stdout: [...lines, summary].join('\n') };

test('SQLite requires its own guarded workload, fixed selector and owned image', () => {
    const mode = parseRecoveryInvocation(['--sqlite', '--image', image]);
    assert.equal(mode.workload, 'sqlite-linux');
    assert.equal(PRESETS[mode.workload].policy, 'build');
    assert.equal(mode.vodOutput, true);
    assert.equal(mode.sqlite, true);
    assert.equal(mode.geoip, false);
    assert.throws(() => parseRecoveryInvocation(['--sqlite', '--image', image, '--ignored']));
    assert.throws(() => parseRecoveryInvocation(['--sqlite', '--image', 'latest']));
});

test('managed fixtures never inherit libpq address overrides', () => {
    const inherited = { PGHOSTADDR: '192.0.2.1', PgHostAddr: '192.0.2.2', PATH: 'bin' };
    const child = workloadEnvironment(PRESETS['vod-output'], inherited);
    assert.equal(child.PGHOSTADDR, undefined);
    assert.equal(child.PgHostAddr, undefined);
    assert.equal(child.PATH, 'bin');
    assert.equal(inherited.PGHOSTADDR, '192.0.2.1');
});

test('SQLite evidence needs named tests and a clean exit', () => {
    assert.deepEqual(verifySqliteRun(success, state), { passed: true, tests: 7 });
    for (const stdout of [summary, success.stdout.replace(lines[0], lines[1]),
        success.stdout.replace(lines[2], ''), success.stdout.replace('7 passed', '8 passed'),
        success.stdout + '\n' + summary]) {
        assert.throws(() => verifySqliteRun({ ...success, stdout }, state));
    }
    assert.throws(() => verifySqliteRun({ ...success, code: 1 }, state));
    assert.throws(() => verifySqliteRun({ ...success, signal: 'SIGTERM' }, state));
    assert.throws(() => verifySqliteRun(success, { ...state, exitCode: 1 }));
    assert.throws(() => verifySqliteRun(success, { ...state, oomKilled: true }));
});

test('SQLite runs offline and retires its exact container on interruption', async () => {
    const events = [];
    const ownership = {
        create: async (id, args, options) => {
            assert.equal(id, image);
            assert.deepEqual(args, ['domains::migration::', '--test-threads=1']);
            assert.equal(options.network, 'none');
            assert.equal(options.entrypoint, '/qualification/evidence/vod-lib-tests');
            assert.equal(options.environment, undefined);
            assert.equal(options.readOnly, true);
            assert.equal(options.user, '65532:65532');
            events.push('create');
            return 'owned';
        },
        start: async () => { throw new Error('cancelled'); },
        remove: async (id) => events.push(id),
    };
    await assert.rejects(runSqliteRuntime({ ownership, image, directory: '.', reserve: {
        admit: async () => events.push('admit'),
    } }), /cancelled/);
    assert.deepEqual(events, ['admit', 'create', 'owned']);
});
