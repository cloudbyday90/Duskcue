/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import { invokeNative } from './qualification-api.mjs';
import { loginFixture } from './qualification-connection.mjs';
import { traceOwnerFetch } from './qualification-event-rotation.mjs';

export async function exerciseUncertainAdoption(page, api, manifest) {
    const [primary, origin] = manifest.origins;
    const read = (server_origin) => invokeNative(page, 'read_session_token', { req: { server_origin } });
    await page.goto(new URL('/settings/household', page.url()).href);
    const password = page.locator('#owner-password');
    await expect(password).toBeVisible();
    await expect.poll(() => api.events.pendingCount(origin)).toBe(1);
    const [old] = api.events.pendingRecords(origin);
    const previous = api.tokens.get(origin);
    const start = api.events.records.length;
    const submissions = api.transportRequests.filter((r) => r.path === '/household-management/password').length;
    const streams = () => api.events.records.slice(start).filter((entry) => entry.path === '/events');
    const trace = await traceOwnerFetch(page, async () => {
        const verification = api.holdVerification(origin);
        try {
            await password.fill(api.scenario.household.password);
            await page.getByRole('button', { name: 'Verify owner password', exact: true }).click();
            await expect.poll(() => verification.count).toBe(1);
            await expect.poll(() => old.aborted).toBe(true);
            expect(old.failure).toBe('net::ERR_ABORTED');
            expect(api.tokens.get(origin) !== previous).toBe(true);
            await api.managementAudit.verifyKeyring(read);
            expect(streams().length).toBe(0);
        } finally {
            verification.release();
        }
        await expect.poll(() => new URL(page.url()).pathname).toBe('/auth/login');
        expect(await read(origin) === null && await read(primary) === api.tokens.get(primary)).toBe(true);
        expect(api.events.pendingCount(origin) + api.events.pendingCount(primary)).toBe(0);
        expect(streams().length).toBe(0);
    });
    expect(trace).toEqual(['proof', 'proof-response', 'context', 'context-response']);
    api.tokens.set(origin, `tonight-fixture-${randomUUID()}`);
    await loginFixture(page, api);
    await expect.poll(() => api.events.pendingCount(origin)).toBe(1);
    expect(streams().length).toBe(1);
    expect(streams()[0].origin === origin && streams()[0].authenticated).toBe(true);
    expect(api.transportRequests.filter((r) => r.path === '/household-management/password').length - submissions).toBe(1);
    await api.managementAudit.verifyKeyring(read);
    return { trace, aborted: true, updatedBeforeCheck: true, clearedAfterFailure: true, primaryRetained: true,
        streamsBeforeLogin: 0, authenticatedAfterLogin: true, submissions: 1 };
}
