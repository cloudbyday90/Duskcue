/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { writable } from 'svelte/store';
import { bindSessionEvents } from '../../src/lib/events/session.js';
import { createEventTransport } from '../../src/lib/events/transport.js';
import { createEventsStore } from '../../src/lib/stores/events.js';

const ready = { user: { id: 'user', active_profile_id: 'first', profile_selection_required: false }, isAuthenticated: true, credential_epoch: 0, credential_pending: false };

describe('event session binding', () => {
    afterEach(() => { vi.useRealTimers(); });
    it('cannot revive a timer or transfer its cursor after proof begins', async () => {
        const auth = writable(ready);
        const requests: RequestInit[] = [];
        vi.useFakeTimers();
        let bearer = 'before';
        const events = createEventsStore({
            eventsUrl: () => 'https://local.invalid/api/v1/events',
            createSource: (options) => createEventTransport({
                ...options, authenticated: true, headers: () => ({ Authorization: 'Bearer ' + bearer }),
                fetcher: async (_url, init) => {
                    requests.push(init!);
                    return new Response('id: previous\ndata: frame\n\n', { headers: { 'Content-Type': 'text/event-stream' } });
                },
            }),
        });
        const stop = bindSessionEvents(auth, events, 'user', 'first');
        await vi.advanceTimersByTimeAsync(0);
        expect(vi.getTimerCount()).toBe(1);
        auth.set({ ...ready, credential_pending: true });
        expect(vi.getTimerCount()).toBe(0);
        await vi.advanceTimersByTimeAsync(60_000);
        expect(requests).toHaveLength(1);
        bearer = 'after';
        auth.set({ ...ready, credential_pending: true, credential_epoch: 1 });
        auth.set({ ...ready, credential_epoch: 1 });
        await vi.advanceTimersByTimeAsync(0);
        expect(requests).toHaveLength(2);
        expect(requests[1].headers).toEqual({ Authorization: 'Bearer after', Accept: 'text/event-stream' });
        stop();
        await vi.advanceTimersByTimeAsync(60_000);
        expect(requests).toHaveLength(2);
    });

    it('closes on profile change and does not reattach after teardown or while selection is required', () => {
        const auth = writable(ready);
        const events = { connect: vi.fn(), disconnect: vi.fn() };
        const stopFirst = bindSessionEvents(auth, events, 'user', 'first');
        const user = { id: 'user', active_profile_id: 'second', profile_selection_required: true };
        auth.set({ ...ready, user });
        expect(events.disconnect).toHaveBeenCalledOnce();
        stopFirst();
        const stopSecond = bindSessionEvents(auth, events, 'user', 'second');
        expect(events.connect).toHaveBeenCalledOnce();
        auth.set({ ...ready, user: { ...user, profile_selection_required: false } });
        expect(events.connect).toHaveBeenCalledTimes(2);
        stopSecond();
        stopSecond();
        auth.set(ready);
        expect(events.connect).toHaveBeenCalledTimes(2);
        expect(events.disconnect).toHaveBeenCalledTimes(2);
    });
});
