/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { expect, type Page, type Request } from '@playwright/test';
import { observe, snapshot } from '../fixtures/event-observer';

function hold() {
    let release!: () => void;
    const waiting = new Promise<void>((resolve) => { release = resolve; });
    return { release, waiting };
}

export async function verifyDuringStartup(page: Page, rotate: () => Promise<void>) {
    const peer = await page.context().newPage();
    const original = hold();
    const current = hold();
    const profiles = hold();
    const errors: string[] = [];
    let proofs = 0;
    let reads = 0;
    let loadingProfiles = false;
    let originalReady = false;
    let cookieChanged = false;
    let previous = '';
    const count = (request: Request) => {
        if (request.method() === 'POST' && request.url().endsWith('/household-management/passkey/finish')) proofs++;
    };
    page.on('request', count);
    peer.on('pageerror', (error) => errors.push(error.name));
    try {
        await observe(peer);
        await peer.route('**/api/v1/profiles', async (route) => {
            loadingProfiles = true;
            await profiles.waiting;
            await route.continue();
        });
        await peer.route('**/api/v1/auth/session-context', async (route) => {
            const first = ++reads === 1;
            const headers = await route.request().allHeaders();
            const cookie = headers.cookie?.split('; ').find((entry) => entry.startsWith('session='));
            if (first) {
                previous = cookie || '';
                const response = await route.fetch({ maxRedirects: 0, timeout: 15_000 });
                originalReady = !!previous && !headers.authorization && response.status() === 200;
                await original.waiting;
                try { await route.fulfill({ response }); }
                finally { await response.dispose(); }
            } else {
                cookieChanged = !!cookie && cookie !== previous && !headers.authorization;
                await current.waiting;
                await route.continue();
            }
        }, { times: 2 });
        await peer.goto('/settings/household');
        await expect.poll(() => originalReady).toBe(true);
        await rotate();
        await expect.poll(() => reads).toBe(2);
        original.release();
        await expect.poll(() => snapshot(peer)).toMatchObject({ created: 0, channel: 1, storage: 1, order: ['read', 'read'] });
        expect(cookieChanged).toBe(true);
        expect(loadingProfiles).toBe(false);
        current.release();
        await expect.poll(() => loadingProfiles).toBe(true);
        expect(await snapshot(peer)).toMatchObject({ created: 0 });
        profiles.release();
        await expect.poll(() => snapshot(peer)).toMatchObject({ created: 1, opened: 1, active: 1, peak: 1 });
        await expect(peer.getByRole('status').filter({ hasText: 'Management verified for this session' })).toBeVisible();
        expect(proofs).toBe(1);
        expect(errors).toEqual([]);
    } finally {
        page.off('request', count);
        original.release();
        current.release();
        profiles.release();
        await peer.close();
    }
}
