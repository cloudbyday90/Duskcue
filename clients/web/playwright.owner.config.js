/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */
import { defineConfig, devices } from '@playwright/test';

const resource = process.env.DUSKCUE_TEST_RESOURCE_ID;
if (resource && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(resource)) throw new Error('Invalid owner qualification identity');

export default defineConfig({
    testDir: './tests/owner-client', workers: 1, retries: 0, timeout: 100_000,
    outputDir: resource ? `../../.cache/owner-client/browser-${resource}` : '../../.cache/owner-client/browser', reporter: 'list',
    use: { baseURL: 'http://localhost:48037', locale: 'en-US', serviceWorkers: 'block', ...devices['Desktop Chrome'] },
    webServer: {
        command: 'npm run dev -- --host 127.0.0.1 --port 48037 --strictPort',
        url: 'http://localhost:48037/auth/login', reuseExistingServer: false, timeout: 120_000,
    },
});
