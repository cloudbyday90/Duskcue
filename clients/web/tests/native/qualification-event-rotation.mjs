/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { expect } from '@playwright/test';

export async function traceOwnerFetch(page, perform) {
    await page.evaluate(() => {
        const trace = [];
        const originalFetch = window.fetch;
        const endpoints = new Map([
            ['/api/v1/household-management/password', 'proof'],
            ['/api/v1/auth/session-context', 'context'],
            ['/api/v1/events', 'stream'],
        ]);
        function record(value) {
            if (trace.length < 24) trace.push(value);
        }
        window.fetch = function (input, init) {
            const kind = endpoints.get(new URL(input instanceof Request ? input.url : input, location.href).pathname);
            if (kind) record(kind);
            const pending = originalFetch.call(this, input, init);
            if (kind && kind !== 'stream') pending.then(() => record(kind + '-response'), () => record(kind + '-failed'));
            return pending;
        };
        window.finishOwnerStreamTrace = () => {
            window.fetch = originalFetch;
            delete window.finishOwnerStreamTrace;
            return trace;
        };
    });
    let trace;
    try {
        await perform();
    } finally {
        trace = await page.evaluate(() => window.finishOwnerStreamTrace());
    }
    expect(trace.length).toBeLessThan(24);
    return trace;
}

export async function observeOwnerStream(page, api, origin, perform, refused = false) {
    const { events } = api;
    await expect.poll(() => events.pendingCount(origin)).toBe(1);
    const [original] = events.pendingRecords(origin);
    const start = events.records.length;
    const trace = await traceOwnerFetch(page, async () => {
        await perform();
        await expect.poll(() => original.aborted).toBe(true);
        await expect.poll(() => events.pendingCount(origin)).toBe(1);
    });
    const attempts = events.records.slice(start).filter((entry) => entry.path === '/events');
    const order = trace.filter((kind) => refused || !kind.startsWith('context'));
    expect(order).toEqual(['proof', 'proof-response', 'stream']);
    if (!refused) {
        expect(trace.slice(0, 4)).toEqual(['proof', 'proof-response', 'context', 'context-response']);
    }
    expect(original.failure).toBe('net::ERR_ABORTED');
    expect(attempts.length).toBe(1);
    const [current] = events.pendingRecords(origin);
    expect(current === attempts[0] && current.authenticated && current.origin === origin && current.lastEventId === null).toBe(true);
    return { trace, refused, aborted: original.aborted, attempts: attempts.length, authorized: current.authenticated };
}
