// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { test, expect } from './fixtures';

for (const candidate of ['/removed-page', '/auth/login', '/fr/auth/setup', '/bad/%', '//other.invalid/login']) {
    test(`authenticated login falls back for ${candidate}`, async ({ page, api }) => {
        await page.goto(`/auth/login?${new URLSearchParams({ return_to: candidate })}`);
        await expect(page).toHaveURL('/dashboard');
        await expect(page.getByRole('heading', { name: 'Recently added', exact: true })).toBeVisible();
        expect(api.authenticated).toBe(true);
    });
}

test('a localized sign-in return preserves the exact query and language', async ({ page, api }) => {
    const destination = '/fr/search?q=Cloud&genre=Drama';
    await page.goto(`/auth/login?${new URLSearchParams({ return_to: destination })}`);
    await expect(page).toHaveURL(destination);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    expect(api.authenticated).toBe(true);
});

test('a stale notification closes without navigating or losing keyboard focus', async ({ page, api }) => {
    await page.route(/\/api\/v1\/notifications(?:\?|$)/, (route) => route.fulfill({
        json: { items: [{ id: 'old', user_id: api.user.id, title: 'Old notification', body: 'Stale', is_read: true, link: '/removed-page' }], has_more: false },
    }));
    await page.goto('/dashboard');
    const bell = page.getByRole('button', { name: 'Notifications', exact: true });
    await bell.press('Enter');
    await page.getByRole('button', { name: /Old notification/ }).press('Enter');
    await expect(bell).toHaveAttribute('aria-expanded', 'false');
    await expect(bell).toBeFocused();
    await expect(page).toHaveURL('/dashboard');
    expect(api.authenticated).toBe(true);
});
