/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { observe, snapshot } from '../fixtures/event-observer';
import { test, expect } from './fixtures';
import { installApiFixture } from '../fixtures/api.js';

test('a password rotation closes the other tab before its one shared-cookie check', async ({ page, context, api }) => {
    api.household.enabled = true;
    api.household.trustedPassword = true;
    const peer = await context.newPage();
    const errors: string[] = [];
    peer.on('pageerror', (error) => errors.push(error.name));
    await installApiFixture(peer, api);
    await observe(peer);
    await observe(page);
    const setCookie = (value: string) => context.addCookies([{ name: 'session', value, url: 'http://127.0.0.1:48037/', sameSite: 'Strict', httpOnly: true }]);
    const changed = crypto.randomUUID();
    let finish!: () => void;
    const answer = new Promise<void>((resolve) => { finish = resolve; });
    try {
        await setCookie(crypto.randomUUID());
        await page.goto('/settings/household');
        await page.locator('#owner-password').fill(api.household.password);
        await peer.goto('/dashboard');
        await expect.poll(() => snapshot(peer)).toMatchObject({ created: 1, active: 1 });
        let eligibleStreams = 0;
        await peer.route('**/api/v1/events', async (route) => {
            const headers = await route.request().allHeaders();
            if (headers.cookie?.split('; ').includes('session=' + changed) && !headers.authorization) eligibleStreams++;
            const frame = 'event: notification\ndata: {"id":"shared-event","title":"New library item"}\n\n';
            await route.fulfill({ contentType: 'text/event-stream', body: 'retry: 60000\n\n' + frame + frame });
        });
        let checks = 0;
        let currentCookie = false;
        await peer.route('**/api/v1/auth/session-context', async (route) => {
            const headers = await route.request().allHeaders();
            currentCookie = headers.cookie?.split('; ').includes('session=' + changed) === true && !headers.authorization;
            checks++;
            await answer;
            await route.fallback();
        });
        await page.route('**/api/v1/household-management/password', async (route) => {
            await setCookie(changed);
            await route.fallback();
        });
        await page.getByRole('button', { name: 'Verify owner password', exact: true }).click();
        await expect(page.getByRole('status').filter({ hasText: 'Management verified for this session' })).toBeVisible();
        await expect.poll(() => checks).toBe(1);
        await expect.poll(() => snapshot(peer)).toMatchObject({ channel: 1, storage: 1 });
        expect(currentCookie).toBe(true);
        const held = await snapshot(peer);
        expect(held.order.slice(-2)).toEqual(['close', 'read']);
        expect(held.active).toBe(0);
        finish();
        await expect.poll(() => snapshot(peer)).toMatchObject({ active: 1, created: 2, peak: 1 });
        await expect(peer.locator('.bell-badge')).toHaveText('1');
        await peer.getByRole('button', { name: 'Notifications', exact: true }).click();
        await expect(peer.getByText('New library item', { exact: true })).toHaveCount(1);
        expect(eligibleStreams).toBe(1);
        expect(await snapshot(page)).toMatchObject({ active: 1, created: 2, peak: 1 });
        expect(checks).toBe(1);
        expect(api.requests.filter((r) => r.path === '/household-management/password')).toHaveLength(1);
        expect(errors).toEqual([]);
    } finally {
        finish();
        await peer.close();
    }
});

test('storage alone retires the stream and the receiving tab can close during verification', async ({ page, context, api }) => {
    const peer = await context.newPage();
    await installApiFixture(peer, api);
    await observe(peer);
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => { finish = resolve; });
    let checks = 0;
    let streams = 0;
    try {
        await page.goto('/dashboard');
        await peer.goto('/dashboard');
        await expect.poll(() => snapshot(peer)).toMatchObject({ opened: 1, active: 1 });
        await peer.route('**/api/v1/events', async (route) => { streams++; await route.fallback(); });
        await peer.route('**/api/v1/auth/session-context', async (route) => {
            checks++;
            await gate;
            if (!peer.isClosed()) await route.fallback();
        });
        await page.evaluate(() => {
            localStorage.setItem('duskcue_session_context_notice', JSON.stringify({ origin: location.origin, nonce: 'storage-only' }));
        });
        await expect.poll(() => checks).toBe(1);
        expect(await snapshot(peer)).toMatchObject({ storage: 1, channel: 0, active: 0 });
        await peer.close();
        finish();
        await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toBeVisible();
        expect(context.pages()).toEqual([page]);
        expect(streams).toBe(0);
    } finally {
        finish();
        if (!peer.isClosed()) await peer.close();
    }
});

test('a second tab supersedes a held read and a failed check cannot reconnect until recovery', async ({ page, context, api }) => {
    const sender = await context.newPage();
    await installApiFixture(sender, api);
    await observe(page);
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => { finish = resolve; });
    const notify = (nonce: string) => sender.evaluate((nonce) => {
        const notice = { nonce, origin: location.origin };
        const channel = new BroadcastChannel('duskcue-session-context');
        channel.postMessage(notice);
        channel.close();
        localStorage.setItem('duskcue_session_context_notice', JSON.stringify(notice));
    }, nonce);
    try {
        await sender.goto('/dashboard');
        await page.goto('/settings/household');
        await expect(page.getByText('Owner-trusted passkeys: 0', { exact: true })).toBeVisible();
        await expect.poll(() => snapshot(page)).toMatchObject({ active: 1 });
        let checks = 0;
        let cancelled = 0;
        page.on('requestfailed', (request) => {
            if (request.url().endsWith('/auth/session-context') && request.failure()?.errorText === 'net::ERR_ABORTED') cancelled++;
        });
        await page.route('**/api/v1/auth/session-context', async (route) => {
            if (++checks === 1) {
                await gate;
                await route.fulfill({ status: 401, json: { status: 401 } });
            } else {
                await route.fulfill({ status: 503, json: { status: 503 } });
            }
        }, { times: 2 });
        await notify('first');
        await expect.poll(() => checks).toBe(1);
        expect(await snapshot(page)).toMatchObject({ created: 1, active: 0 });
        const failed = page.waitForResponse((res) => res.url().endsWith('/auth/session-context') && res.status() === 503);
        await notify('second');
        await failed;
        finish();
        await expect.poll(() => cancelled).toBe(1);
        await expect.poll(() => snapshot(page)).toMatchObject({ channel: 2, storage: 2, created: 1, active: 0 });
        await page.getByRole('button', { name: 'Check status', exact: true }).click();
        await expect(page.getByText('Owner-trusted passkeys: 0', { exact: true })).toBeVisible();
        await expect.poll(() => snapshot(page)).toMatchObject({ created: 2, active: 1, peak: 1 });
        expect(checks).toBe(2);
        expect(api.requests.some((r) => r.path === '/household-management/password')).toBe(false);
    } finally {
        finish();
        await sender.close();
    }
});
