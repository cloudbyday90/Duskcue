/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { test, expect, type Page } from '@playwright/test';

const bell = (tab: Page) => tab.getByRole('button', { name: 'Notifications', exact: true });

test('a delayed real logout cannot erase a later same-account login or use it for old commands', async ({ page, context }) => {
    const fixture = JSON.parse(await readFile(process.env.DUSKCUE_OWNER_FIXTURE!, 'utf8'));
    const next = await context.newPage();
    async function prepare(tab: Page) {
        await tab.goto('/auth/login');
        await tab.getByRole('button', { name: 'Password', exact: true }).click();
        await tab.getByLabel('Username', { exact: true }).fill(fixture.browserUsername);
        await tab.getByLabel('Password', { exact: true }).fill(fixture.password);
    }
    async function enter(tab: Page) {
        await tab.getByRole('button', { name: 'Sign In', exact: true }).click();
        await expect(bell(tab)).toBeVisible();
    }
    async function session() {
        const response = await context.request.get('/api/v1/auth/session-context');
        expect(response.status()).toBe(200);
        return (await response.json()).session_id;
    }
    const headers = (id: string) => ({ 'X-Duskcue-Session': id });
    let release!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    let ready = false;
    let submissions = 0;
    try {
        await prepare(page);
        await prepare(next);
        await enter(page);
        const prior = await session();
        await page.route('**/api/v1/auth/logout', async (route) => {
            submissions++;
            expect((await route.request().allHeaders())['x-duskcue-session'] === prior).toBe(true);
            const response = await route.fetch();
            expect(response.status()).toBe(200);
            expect(Object.hasOwn(response.headers(), 'set-cookie')).toBe(false);
            ready = true;
            await held;
            await route.fulfill({ response });
        });
        await page.getByRole('button', { name: 'User menu', exact: true }).click();
        await page.getByRole('button', { name: 'Sign out', exact: true }).click();
        await expect.poll(() => ready).toBe(true);
        expect((await context.request.get('/api/v1/auth/session-context')).status()).toBe(401);
        await enter(next);
        const current = await session();
        expect(current !== prior).toBe(true);
        release();
        await expect(page).toHaveURL(/\/auth\/login$/);
        expect(await next.evaluate(() => !!localStorage.getItem('duskcue_user'))).toBe(true);
        expect((await context.cookies()).some((cookie) => cookie.name === 'session' && cookie.httpOnly)).toBe(true);
        expect(await session() === current).toBe(true);
        await test.step('Reserve three real auth rate-limit intervals for the logout checks', () => delay(18_300));
        for (const path of ['/notifications/read-all', '/auth/logout', '/auth/logout-all', '/user/sign-out-everywhere']) {
            const stale = await context.request.post('/api/v1' + path, { headers: headers(prior) });
            expect(stale.status()).toBe(401);
        }
        expect(await session() === current).toBe(true);
        expect(submissions).toBe(1);
        const all = await context.request.post('/api/v1/auth/logout-all', { headers: headers(current) });
        expect(all.status()).toBe(200);
        expect(Object.hasOwn(all.headers(), 'set-cookie')).toBe(false);
        expect((await context.request.get('/api/v1/auth/session-context')).status()).toBe(401);
    } finally {
        release();
        await next.close();
    }
});
