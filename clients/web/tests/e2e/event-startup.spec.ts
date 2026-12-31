/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { test, expect } from './fixtures';
import { observe, snapshot } from '../fixtures/event-observer';
import { installApiFixture } from '../fixtures/api.js';
import { fixtureSessionContext } from '../fixtures/household.js';

for (const [oldStatus, latestStatus] of [[200, 503], [401, 200], [200, 401]]) {
    test(`startup discards a superseded ${oldStatus} before a current ${latestStatus}`, async ({ page, context, api }) => {
        const sender = await context.newPage();
        await installApiFixture(sender, api);
        const ready = sender.waitForRequest('**/api/v1/events');
        await sender.goto('/dashboard');
        await ready;
        await observe(page);
        let releaseOld!: () => void;
        const held = new Promise<void>((resolve) => { releaseOld = resolve; });
        let releaseLatest!: () => void;
        const latest = new Promise<void>((resolve) => { releaseLatest = resolve; });
        const original = fixtureSessionContext(api);
        let checks = 0;
        let aborted = 0;
        page.on('requestfailed', (request) => {
            if (request.url().endsWith('/auth/session-context') && request.failure()?.errorText === 'net::ERR_ABORTED') aborted++;
        });
        await page.route('**/api/v1/auth/session-context', async (route) => {
            const initial = ++checks === 1;
            await (initial ? held : latest);
            const status = initial ? oldStatus : latestStatus;
            const json = status === 200 ? (initial ? original : fixtureSessionContext(api)) : { status };
            await route.fulfill({ status, json });
        });
        try {
            const first = page.waitForRequest('**/api/v1/auth/session-context');
            await page.goto('/dashboard');
            await first;
            await expect.poll(() => checks).toBe(1);
            api.household.revision = '1';
            await sender.evaluate(() => {
                const notice = { nonce: 'during-startup', origin: location.origin };
                const channel = new BroadcastChannel('duskcue-session-context');
                channel.postMessage(notice);
                channel.close();
                localStorage.setItem('duskcue_session_context_notice', JSON.stringify(notice));
            });
            await expect.poll(() => snapshot(page)).toMatchObject({ channel: 1, storage: 1 });
            await expect.poll(() => checks).toBe(2);
            releaseOld();
            await expect.poll(() => aborted).toBe(1);
            expect(await snapshot(page)).toMatchObject({ order: ['read', 'read'], created: 0 });
            expect(await page.evaluate(() => !!localStorage.getItem('duskcue_user'))).toBe(true);
            releaseLatest();
            if (latestStatus === 200) {
                await expect.poll(() => snapshot(page)).toMatchObject({ created: 1, opened: 1, peak: 1 });
            } else {
                await expect(page).toHaveURL(/\/auth\/login/);
                expect(await snapshot(page)).toMatchObject({ created: 0, opened: 0 });
            }
            expect(await page.evaluate(() => !!localStorage.getItem('duskcue_user'))).toBe(latestStatus !== 401);
            expect(checks).toBe(2);
        } finally {
            releaseOld();
            releaseLatest();
            await sender.close();
        }
    });
}
