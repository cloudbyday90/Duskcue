/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { test, expect } from './fixtures';

test.beforeEach(async ({ page, api }) => {
    api.household.enabled = true;
    api.household.trustedPassword = true;
    await page.addInitScript(() => {
        const opened = new Set<EventSource>();
        let created = 0;
        window.EventSource = class extends EventSource {
            constructor(url: string | URL, options?: EventSourceInit) {
                super(url, options);
                opened.add(this);
                created++;
            }
            close() {
                opened.delete(this);
                super.close();
            }
        };
        Object.defineProperty(window, 'eventCounts', { get: () => [created, opened.size] });
    });
    await page.goto('/settings/household');
    await expect(page.locator('#owner-password')).toBeVisible();
    await expect.poll(() => page.evaluate(() => Reflect.get(window, 'eventCounts'))).toEqual([1, 1]);
});

test('cookie owner rotation waits for authoritative adoption before reconnecting once', async ({ page, api }) => {
    const counts = () => page.evaluate(() => Reflect.get(window, 'eventCounts'));
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    let verifying = false;
    await page.route('**/api/v1/auth/session-context', async (route) => {
        verifying = true;
        await gate;
        await route.fallback();
    }, { times: 1 });
    try {
        await page.locator('#owner-password').fill(api.household.password);
        await page.getByRole('button', { name: 'Verify owner password', exact: true }).click();
        await expect.poll(() => verifying).toBe(true);
        expect(await counts()).toEqual([1, 0]);
    } finally { release(); }
    await expect(page.getByRole('status').filter({ hasText: 'Management verified for this session' })).toBeVisible();
    await expect.poll(counts).toEqual([2, 1]);
    expect(api.requests.filter((entry) => entry.path === '/household-management/password')).toHaveLength(1);
});

test('refused proof preserves viewing and uncertain adoption waits for a verified read', async ({ page }) => {
    const counts = () => page.evaluate(() => Reflect.get(window, 'eventCounts'));
    const verify = page.getByRole('button', { name: 'Verify owner password', exact: true });
    const check = page.getByRole('button', { name: 'Check status', exact: true });
    const input = page.locator('#owner-password');
    await input.fill('incorrect');
    await verify.click();
    await expect(page.getByRole('alert')).toContainText('viewing session has not been signed out');
    await expect.poll(counts).toEqual([2, 1]);
    await check.click();
    await expect(input).toBeVisible();
    let submissions = 0;
    await page.route('**/api/v1/household-management/password', async (route) => {
        submissions++;
        await route.fulfill({ contentType: 'application/json', body: '{}' });
    });
    await input.fill('unconfirmed');
    await verify.click();
    await expect(page.getByRole('alert')).toContainText('could not be confirmed');
    expect(await counts()).toEqual([2, 0]);
    await page.route('**/api/v1/auth/session-context', (route) => route.fulfill({ status: 503, json: { status: 503 } }), { times: 1 });
    await check.click();
    await expect(check).toBeEnabled();
    await expect(page.getByRole('alert')).toBeVisible();
    expect(await counts()).toEqual([2, 0]);
    await check.click();
    await expect(input).toBeVisible();
    await expect.poll(counts).toEqual([3, 1]);
    expect(submissions).toBe(1);
});
