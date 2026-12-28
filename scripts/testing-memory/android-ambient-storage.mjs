// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.


const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const root = '/api/v1/playback-commands';

export function verifyAmbientStorage({ start, output }, secure, observer) {
    const matches = (entry, method, path, status) => entry.method === method &&
        entry.path === path && entry.status === status && entry.complete && !entry.dropped;
    const starts = secure.filter(entry => entry.method === 'POST' && entry.path === root);
    const withdrawals = secure.filter(entry => entry.path.endsWith('/withdraw'));
    const switches = secure.filter(entry => entry.path.endsWith('/switch'));
    const settlement = `${root}/${start}/settlement`;
    if (!uuid.test(start) || !uuid.test(output) || output === start ||
        starts.length !== 1 || !matches(starts[0], 'POST', root, 202) || !starts[0].contextBound ||
        withdrawals.length !== 1 || !matches(withdrawals[0], 'POST', `${root}/${start}/withdraw`, 202) ||
        switches.length !== 2 || !switches.every(entry => matches(entry, 'POST', entry.path, 200)) ||
        secure.indexOf(switches[0]) >= secure.indexOf(starts[0]) ||
        secure.indexOf(starts[0]) >= secure.indexOf(switches[1]) ||
        secure.indexOf(switches[1]) >= secure.indexOf(withdrawals[0]) ||
        secure.some(entry => entry.path.includes('/outputs/') || entry.path.endsWith('/checkpoint') ||
            entry.path.endsWith('/configuration') || entry.path.endsWith('/renew')) ||
        observer.some(entry => entry.method !== 'GET' || ![settlement, '/api/v1/auth/session-context'].includes(entry.path)) ||
        !observer.some(entry => matches(entry, 'GET', settlement, 200))) {
        throw new Error('Ambient storage switch evidence differs.');
    }
    return { start, output };
}
