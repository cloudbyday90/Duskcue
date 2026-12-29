// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { runOfflineLibrary } from './offline-library.mjs';

const required = [
    'plex_database_tests::plex_reader_uses_qualified_sqlite_and_refuses_writes',
    'plex_database_tests::plex_reader_observes_committed_wal_without_dirty_reads',
    'plex_database_tests::plex_reader_never_creates_missing_input',
    'plex_database_tests::plex_reader_rejects_incomplete_schema_and_invalid_account_columns',
    'plex_database_tests::plex_reader_rejects_truncated_database_as_migr_005',
    'tests::plex_sqlite_extraction_reads_users_watch_state_and_secondary_guids',
    'tests::plex_database_file_validator_rejects_non_sqlite_file',
];

export function verifySqliteRun(execution, state) {
    const lines = execution.stdout.split(/\r?\n/);
    const summaries = lines.filter((line) => line.startsWith('test result:'));
    const count = Number(/^test result: ok\. (\d+) passed; 0 failed; 0 ignored;/.exec(summaries[0])?.[1]);
    const cases = lines.filter((line) => line.startsWith('test domains::migration::') && line.endsWith(' ... ok'));
    if (execution.code !== 0 || execution.signal || state.status !== 'exited' || state.running
        || state.exitCode !== 0 || state.oomKilled !== false || summaries.length !== 1
        || count !== cases.length || new Set(cases).size !== count
        || !required.every((name) => cases.includes('test domains::migration::service::' + name + ' ... ok'))) {
        throw new Error('Managed Linux SQLite tests failed or evidence was incomplete.');
    }
    return { passed: true, tests: count };
}

export async function runSqliteRuntime(context) {
    const { execution, state } = await runOfflineLibrary(context, 'sqlite');
    return verifySqliteRun(execution, state);
}
