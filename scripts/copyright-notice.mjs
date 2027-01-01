/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */


import { readFileSync } from 'node:fs';
import { preserveMigrationCopyright } from './copyright-migrations.mjs';

export function declaredRange(document) {
    const lines = document.split(/\r?\n/).filter(line => /^\s*Copyright \(C\)/.test(line));
    const match = /^Copyright \(C\) 2026(?:-(\d{4}))? Duskcue Contributors$/.exec(lines[0]);
    const year = match?.[1] ?? '2026';
    if (lines.length !== 1 || !match || year < '2026') {
        throw new Error('Expected one Duskcue Contributors notice starting in 2026 in COPYRIGHT.md');
    }
    return '2026-' + year;
}

export function projectRange() {
    return declaredRange(readFileSync(new URL('../COPYRIGHT.md', import.meta.url), 'utf8'));
}

export function requiredRange(file, range) {
    const path = file.replaceAll('\\', '/');
    if (!path.startsWith('server/migrations/')) return range;
    const year = /^server\/migrations\/(\d{4})\d{10}_/.exec(path)?.[1];
    if (!year || year < '2026' || year > range.slice(-4)) {
        throw new Error('Migration timestamp outside the declared range: ' + path);
    }
    return '2026-' + year;
}

export function preserveSql(file, content) {
    return preserveMigrationCopyright(file, content) || file.replaceAll('\\', '/').startsWith('server/migrations/');
}
