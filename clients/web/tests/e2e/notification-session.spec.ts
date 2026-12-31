/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import type { createApiScenario } from '../fixtures/api.js';

const bell = (page: Page) => page.getByRole('button', { name: 'Notifications', exact: true });
const row = (user_id: string, title: string, id = 'notice') => ({
    id, user_id, title, body: 'Account message', category: 'system', is_read: false, created_at: '2026-12-01T00:00:00Z',
});
function hold() {
    let release!: () => void;
    const waiting = new Promise<void>((resolve) => { release = resolve; });
    return { release, waiting };
}

async function switchAccount(page: Page, api: ReturnType<typeof createApiScenario>) {
    await page.getByRole('button', { name: 'User menu', exact: true }).click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page).toHaveURL(/\/auth\/login$/);
    await page.route('**/api/v1/auth/login', async (route) => {
        api.user = { ...api.user, id: '019a4567-1234-7000-8000-000000000808' };
        api.household.sessionId = '019a4567-1234-7000-8000-000000000809';
        api.authenticated = true;
        await route.fulfill({ json: { user: api.user } });
    });
    await page.getByRole('button', { name: 'Password', exact: true }).click();
    await page.getByLabel('Username', { exact: true }).fill('second');
    await page.getByLabel('Password', { exact: true }).fill('fixture-password');
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(bell(page)).toBeVisible();
}

test('changing accounts cancels the previous feed and count before revealing the next bell', async ({ page, api }) => {
    const gate = hold();
    const original = api.user.id;
    let started = 0;
    let aborted = 0;
    const paths = /\/api\/v1\/notifications(?:\/unread-count)?(?:\?.*)?$/;
    page.on('requestfailed', (request) => {
        if (paths.test(request.url()) && request.failure()?.errorText === 'net::ERR_ABORTED') aborted++;
    });
    await page.route(paths, async (route) => {
        const old = api.user.id === original;
        if (old) { started++; await gate.waiting; }
        const json = route.request().url().endsWith('/unread-count')
            ? { unread_count: old ? 9 : 1 }
            : { items: [row(old ? original : api.user.id, old ? 'Previous account' : 'Current account')], cursor: null, has_more: false };
        await route.fulfill({ json });
    });
    try {
        await page.goto('/dashboard');
        await expect(bell(page)).toBeVisible();
        await expect.poll(() => started).toBe(2);
        await switchAccount(page, api);
        await bell(page).click();
        await expect(page.getByText('Current account', { exact: true })).toBeVisible();
        await expect.poll(() => aborted).toBe(2);
        gate.release();
        await expect(page.locator('.bell-badge')).toHaveText('1');
        await expect(page.getByText('Previous account', { exact: true })).toHaveCount(0);
    } finally { gate.release(); }
});

test('retiring an open notification cancels its write and suppresses navigation and feedback', async ({ page, api }) => {
    const gate = hold();
    const original = api.user.id;
    let writes = 0;
    let cancelled = false;
    await page.route('**/api/v1/notifications?*', async (route) => {
        const items = api.user.id === original
            ? [{ ...row(api.user.id, 'Open prior alert'), link: '/settings/notifications' }]
            : [row(api.user.id, 'Independent alert')];
        await route.fulfill({ json: { items } });
    });
    page.on('requestfailed', (request) => {
        if (request.url().endsWith('/notifications/notice/read')) cancelled = request.failure()?.errorText === 'net::ERR_ABORTED';
    });
    await page.route('**/api/v1/notifications/notice/read', async (route) => {
        expect(route.request().method()).toBe('POST');
        writes++;
        await gate.waiting;
        await route.fulfill({ status: 204 });
    });
    try {
        await page.goto('/dashboard');
        const trigger = bell(page);
        await trigger.press('Enter');
        await expect(trigger).toHaveAttribute('aria-expanded', 'true');
        const item = page.getByRole('button', { name: /Open prior alert/ });
        await item.press('Escape');
        await expect(trigger).toBeFocused();
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
        await trigger.press('Space');
        await item.press('Enter');
        await expect.poll(() => writes).toBe(1);
        await page.keyboard.press('Escape');
        await switchAccount(page, api);
        await expect.poll(() => cancelled).toBe(true);
        gate.release();
        await trigger.click();
        await expect(page.getByText('Independent alert', { exact: true })).toBeVisible();
        await expect(page).toHaveURL(/\/dashboard$/);
        await expect(page.getByText('Failed to mark notification as read')).toHaveCount(0);
        expect(writes).toBe(1);
    } finally { gate.release(); }
});

test('Settings owns a single initial list and loads each page once without duplicate rows', async ({ page, api }) => {
    const gate = hold();
    const cursors: (string | null)[] = [];
    await page.route('**/api/v1/user/notification-preferences', (route) => route.fulfill({ json: { preferences: [] } }));
    await page.route('**/api/v1/user/push-devices', (route) => route.fulfill({ json: { devices: [] } }));
    await page.route('**/api/v1/notifications?*', async (route) => {
        const query = new URL(route.request().url()).searchParams;
        expect(query.get('limit')).toBe('20');
        const cursor = query.get('cursor');
        cursors.push(cursor);
        if (cursor) await gate.waiting;
        const json = cursor
            ? { items: [row(api.user.id, 'First alert'), row(api.user.id, 'Second alert', 'other')], has_more: false }
            : { items: [row(api.user.id, 'First alert')], cursor: 'second', has_more: true };
        await route.fulfill({ json });
    });
    try {
        await page.goto('/settings/notifications');
        const more = page.getByRole('button', { name: 'Load more', exact: true });
        await more.click();
        await expect(page.getByRole('button', { name: 'Loading…', exact: true })).toBeDisabled();
        gate.release();
        await expect(page.getByText('Second alert', { exact: true })).toBeVisible();
        await expect(page.getByText('First alert', { exact: true })).toHaveCount(1);
        await expect(more).toHaveCount(0);
        expect(cursors).toEqual([null, 'second']);
    } finally { gate.release(); }
});

test('a new account never displays the previous account while its own list is pending', async ({ page, api }) => {
    const gate = hold();
    const original = api.user.id;
    let pending = false;
    await page.route('**/api/v1/notifications?*', async (route) => {
        const old = api.user.id === original;
        if (!old) { pending = true; await gate.waiting; }
        await route.fulfill({ json: { items: [row(old ? original : api.user.id, old ? 'Prior message' : 'New message')] } });
    });
    try {
        await page.goto('/dashboard');
        await bell(page).click();
        await expect(page.getByText('Prior message', { exact: true })).toBeVisible();
        await page.keyboard.press('Escape');
        await switchAccount(page, api);
        await expect.poll(() => pending).toBe(true);
        await bell(page).click();
        await expect(page.getByText('Prior message', { exact: true })).toHaveCount(0);
        gate.release();
        await expect(page.getByText('New message', { exact: true })).toBeVisible();
    } finally { gate.release(); }
});

test('page suspension cancels pagination, preferences and devices before a fresh Settings view', async ({ page, api }) => {
    const gate = hold();
    let reads = 0;
    let held = 0;
    let cancelled = 0;
    const pending = /\/api\/v1\/(?:user\/(?:push-devices|notification-preferences)|notifications\?[^#]*cursor=old(?:&[^#]*)?)$/;
    page.on('requestfailed', (request) => {
        if (pending.test(request.url()) && request.failure()?.errorText === 'net::ERR_ABORTED') cancelled++;
    });
    await page.route('**/api/v1/notifications?*', async (route) => {
        reads++;
        const json = reads === 1
            ? { items: [row(api.user.id, 'Retiring view')], cursor: 'old', has_more: true }
            : { items: [row(api.user.id, 'Restored view')] };
        await route.fulfill({ json });
    });
    await page.route(pending, async (route) => {
        if (held < 3) {
            held++;
            await gate.waiting;
            await route.fulfill({ status: 503, json: { detail: 'Retired error' } });
        } else {
            await route.fulfill({ json: { preferences: [], devices: [] } });
        }
    });
    try {
        await page.goto('/settings/notifications');
        const more = page.getByRole('button', { name: 'Load more', exact: true });
        await more.click();
        await expect.poll(() => held).toBe(3);
        await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
        await expect.poll(() => cancelled).toBe(3);
        await expect(bell(page)).toHaveCount(0);
        await expect(page.getByText('Retiring view', { exact: true })).toHaveCount(0);
        await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
        await expect(page.getByText('Restored view', { exact: true })).toBeVisible();
        gate.release();
        await expect(more).toHaveCount(0);
        await expect(page.getByText('Retired error')).toHaveCount(0);
        await expect(bell(page)).toHaveCount(1);
        expect(reads).toBe(2);
    } finally { gate.release(); }
});
