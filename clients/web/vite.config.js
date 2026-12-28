/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import { sveltekit } from '@sveltejs/kit/vite';
import adapterNode from '@sveltejs/adapter-node';
import adapterStatic from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { defineConfig } from 'vite';

const BACKEND_URL = process.env.DUSKCUE_BACKEND_URL || 'http://localhost:48027';

export default defineConfig({
    plugins: [
        paraglideVitePlugin({
            project: './project.inlang',
            outdir: './src/lib/paraglide',
            strategy: ['url', 'cookie', 'preferredLanguage', 'baseLocale'],
        }),
        sveltekit({
            preprocess: vitePreprocess(),
            adapter: process.env.DUSKCUE_WEB_ADAPTER === 'static'
                ? adapterStatic({
                    pages: 'build/client',
                    assets: 'build/client',
                    fallback: 'index.html',
                    strict: false,
                })
                : adapterNode(),
            version: { pollInterval: 0 },
        }),
    ],
    server: {
        proxy: {
            '/api': {
                target: BACKEND_URL,
                changeOrigin: true,
            },
            '/health': {
                target: BACKEND_URL,
                changeOrigin: true,
            },
            '/metrics': {
                target: BACKEND_URL,
                changeOrigin: true,
            },
        },
    },
});

