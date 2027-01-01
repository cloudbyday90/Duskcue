/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { observe, snapshot } from '../fixtures/event-observer';
import { installApiFixture } from '../fixtures/api.js';

const bell = (page: Page) => page.getByRole('button', { name: 'Notifications', exact: true });

async function signOut(page: Page) {
    await page.getByRole('button', { name: 'User menu', exact: true }).click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
}

function hold() {
    let release!: () => void;
    const waiting = new Promise<void>((resolve) => { release = resolve; });
    return { release, waiting };
}

test('ordinary logout retires the other tab before checking the shared cookie once', async ({ page, context, api }) => {
    const peer = await context.newPage();
    const gate = hold();
    await installApiFixture(peer, api);
    await observe(peer);
    let reads = 0;
    try {
        await peer.goto('/dashboard');
        await expect(bell(peer)).toBeVisible();
        await page.goto('/dashboard');
        await expect(bell(page)).toBeVisible();
        await peer.route('**/api/v1/auth/session-context', async (route) => {
            reads++;
            await gate.waiting;
            await route.fulfill({ status: 401, json: { title: 'AUTH_005', status: 401 } });
        });
        await signOut(page);
        await expect(page).toHaveURL(/\/auth\/login$/);
        await expect.poll(() => snapshot(peer)).toMatchObject({ active: 0, channel: 1, storage: 1 });
        expect((await snapshot(peer)).order.slice(-2)).toEqual(['close', 'read']);
        await expect(bell(peer)).toHaveCount(0);
        gate.release();
        await expect(peer).toHaveURL(/\/auth\/login$/);
        expect(reads).toBe(1);
        expect(api.requests.filter((r) => r.path === '/auth/logout')).toHaveLength(1);
    } finally { gate.release(); await peer.close(); }
});

for (const missed of [false, true]) {
    test(missed ? 'a protected click detects a missed change without dispatching it'
        : 'a new login retires a different account without adopting its cached identity', async ({ page, api, context }) => {
        const peer = await context.newPage();
        const gate = hold();
        let reads = 0;
        let writes = 0;
        const first = api.user.id;
        try {
            api.authenticated = false;
            await page.goto('/auth/login');
            await page.getByRole('button', { name: 'Password', exact: true }).click();
            api.authenticated = true;
            await installApiFixture(peer, api);
            if (missed) {
                await peer.addInitScript(() => {
                    window.addEventListener('storage', (e) => e.stopImmediatePropagation(), true);
                    Object.defineProperty(window, 'BroadcastChannel', { value: undefined });
                });
            } else await observe(peer);
            await peer.route('**/api/v1/notifications?*', (route) => route.fulfill({
                json: { items: [{ id: 'previous', user_id: first, title: 'Private prior view', is_read: false }] },
            }));
            await peer.route('**/api/v1/notifications/unread-count', (route) => route.fulfill({ json: { unread_count: 1 } }));
            await peer.route('**/api/v1/notifications/read-all', (route) => {
                writes++;
                return route.fulfill({ json: { marked_read: 1 } });
            });
            await peer.goto('/dashboard');
            await bell(peer).click();
            await expect(peer.getByText('Private prior view', { exact: true })).toBeVisible();
            await peer.route('**/api/v1/auth/session-context', async (route) => {
                reads++;
                await gate.waiting;
                await route.fallback();
            });
            await page.route('**/api/v1/auth/login', (route) => {
                api.user = { ...api.user, id: '019a4567-1234-7000-8000-000000000808' };
                api.household.sessionId = '019a4567-1234-7000-8000-000000000809';
                return route.fulfill({ json: { user: api.user } });
            });
            await page.getByLabel('Username', { exact: true }).fill('second');
            await page.getByLabel('Password', { exact: true }).fill('fixture-password');
            await page.getByRole('button', { name: 'Sign In', exact: true }).click();
            await expect(bell(page)).toBeVisible();
            if (missed) {
                expect(reads).toBe(0);
                await peer.getByRole('button', { name: 'Mark all read' }).evaluate((node: HTMLButtonElement) => node.click());
            } else {
                await expect.poll(() => snapshot(peer)).toMatchObject({ active: 0, channel: 1, storage: 1 });
            }
            await expect.poll(() => reads).toBe(1);
            await expect(peer.getByText('Private prior view', { exact: true })).toHaveCount(0);
            await expect(bell(peer)).toHaveCount(0);
            gate.release();
            await expect(peer).toHaveURL(/\/auth\/login$/);
            expect(writes).toBe(0);
            expect(reads).toBe(1);
            expect(await page.evaluate(() => JSON.parse(localStorage.getItem('duskcue_user')!).id)).toBe(api.user.id);
            await expect(bell(page)).toBeVisible();
        } finally { gate.release(); await peer.close(); }
    });
}
