/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */
import type { Page } from '@playwright/test';

export async function observe(page: Page) {
    await page.addInitScript(() => {
        const state = { created: 0, opened: 0, active: 0, peak: 0, channel: 0, storage: 0, order: [] as string[] };
        const mark = (type: string) => { if (state.order.length < 32) state.order.push(type); };
        const listener = new BroadcastChannel('duskcue-session-context');
        listener.onmessage = () => { state.channel++; };
        window.addEventListener('storage', (event) => {
            if (event.key === 'duskcue_session_context_notice') state.storage++;
        });
        window.addEventListener('pagehide', () => listener.close(), { once: true });
        const original = window.fetch;
        window.fetch = function (input, init) {
            if (new URL(input instanceof Request ? input.url : input, location.href).pathname === '/api/v1/auth/session-context') mark('read');
            return original.call(this, input, init);
        };
        window.EventSource = class extends EventSource {
            private closed = false;
            constructor(url: string | URL, options?: EventSourceInit) {
                super(url, options);
                this.addEventListener('open', () => { state.opened++; });
                state.created++;
                state.active++;
                state.peak = Math.max(state.peak, state.active);
                mark('open');
            }
            close() {
                if (!this.closed) {
                    this.closed = true;
                    state.active--;
                    mark('close');
                }
                super.close();
            }
        };
        Object.defineProperty(window, 'observedStreams', { value: state });
    });
}

export const snapshot = (page: Page) => page.evaluate(() => Reflect.get(window, 'observedStreams'));
