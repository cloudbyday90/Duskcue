/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { preserveMigrationCopyright } from './copyright-migrations.mjs';
import { declaredRange, preserveSql, requiredRange } from './copyright-notice.mjs';

test('the tracked notice controls both sides of a year boundary', () => {
    const notice = 'Copyright (C) 2026 Duskcue Contributors';
    assert.equal(declaredRange(notice), '2026-2026');
    assert.equal(declaredRange(notice.replace('2026', '2026-2027') + '\r\n'), '2026-2027');
    for (const invalid of ['', notice + '\n' + notice, notice.replace('2026', '2026-2025'),
        notice.replace('2026', '2027'), notice.replace('Duskcue', 'Other')]) {
        assert.throws(() => declaredRange(invalid));
    }
});

test('the annual update verifies migration dates without granting the writers access', () => {
    const file = 'server/migrations/20261028120000_vod_start_settlement.sql';
    const next = file.replace('2026', '2027');
    assert.equal(requiredRange(file, '2026-2027'), '2026-2026');
    assert.equal(requiredRange(next, '2026-2027'), '2026-2027');
    assert.equal(requiredRange('server/src/example.rs', '2026-2027'), '2026-2027');
    assert.throws(() => requiredRange(next, '2026-2026'));
    assert.throws(() => requiredRange('server/migrations/invalid.sql', '2026-2027'));
    assert.equal(preserveSql(file, ''), true);
    assert.equal(preserveSql(next.replaceAll('/', '\\'), ''), true);
    assert.equal(preserveSql('server/src/example.rs', ''), false);
});

for (const file of ['server/migrations/20261003000000_fix_search_language_configs.sql', 'server/migrations/20261003010000_create_fire_catalog_registry.sql']) {
    test(`preserves exact existing migration bytes: ${file}`, async () => {
        const content = await readFile(new URL(`../${file}`, import.meta.url));
        assert.equal(preserveMigrationCopyright(file, content), true);
        assert.equal(preserveMigrationCopyright(file.replaceAll('/', '\\'), content), true);
        assert.throws(() => preserveMigrationCopyright(file, Buffer.concat([content, Buffer.from('\n')])));
        assert.throws(() => preserveMigrationCopyright(file, Buffer.concat([Buffer.from('-- New header\n'), content])));
    });
}

test('only the original legacy cutoff and exact frozen paths are exempt', () => {
    assert.equal(preserveMigrationCopyright('server/migrations/20260701050000_existing.sql', ''), true);
    assert.equal(preserveMigrationCopyright('server/migrations/20260701050001_new.sql', ''), false);
    assert.equal(preserveMigrationCopyright('server/migrations/20261003000000_different.sql', ''), false);
    assert.equal(preserveMigrationCopyright('server/migrations/20261008000000_future.sql', ''), false);
    assert.equal(preserveMigrationCopyright('server/src/example.rs', ''), false);
});
