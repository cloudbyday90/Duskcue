// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';
import browser from './playwright.config.js';

export default defineConfig({
    ...browser,
    testDir: './tests/static',
    webServer: undefined,
    retries: 0,
    reporter: 'list',
    outputDir: fileURLToPath(new URL('../../.cache/tonight-web/playwright/static', import.meta.url)),
    use: { ...browser.use, baseURL: 'https://desktop.invalid' },
});
