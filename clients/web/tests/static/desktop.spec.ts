// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { lstat, realpath } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '../e2e/desktop-fixtures';

const client = fileURLToPath(new URL('../../build/client/', import.meta.url));

test('static fallback hydrates a deep link and preserves keyboard navigation before connection', async ({ context, page, api, desktop, baseURL }) => {
    const root = await realpath(client);
    const loaded = new Set<string>();
    const blocked: string[] = [];
    await context.route('**/*', async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const document = request.isNavigationRequest() && url.pathname === '/dashboard';
        const asset = /^\/_app\/(?:[\w-]+\/)*[\w.-]+\.(?:js|css|woff2?|json|svg)$/.test(url.pathname);
        if (request.method() !== 'GET' || url.origin !== baseURL || !(document || asset)) {
            blocked.push(url.pathname);
            return route.abort();
        }
        const path = await realpath(resolve(root, document ? 'index.html' : url.pathname.slice(1)));
        const info = await lstat(path);
        if (!path.startsWith(root + sep) || !info.isFile() || info.size > 2 * 1024 * 1024) return route.abort();
        loaded.add(url.pathname);
        return route.fulfill({ path });
    });
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Connect to your server', exact: true })).toBeVisible();
    const url = page.getByLabel('Server URL', { exact: true });
    await url.focus();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Network mode', { exact: true })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(url).toBeFocused();
    expect(desktop.calls.some(({ command }) => command === 'read_server_connections')).toBe(true);
    expect(api.requests).toEqual([]);
    expect(blocked).toEqual([]);
    for (const entry of ['start', 'app']) {
        expect([...loaded].some((path) => path.startsWith(`/_app/immutable/entry/${entry}.`))).toBe(true);
    }
});
