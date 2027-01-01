/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { createApiScenario } from '../fixtures/api.js';
import { fixtureSessionContext } from '../fixtures/household.js';

const origin = 'https://tab.invalid';
const userKey = 'duskcue_user';
const marker = 'duskcue_account_revision';
const notice = 'duskcue_session_context_notice';

function hold() {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    return { release, pending };
}

async function setup() {
    vi.resetModules();
    const page = new EventTarget();
    const messages: unknown[] = [];
    vi.stubGlobal('BroadcastChannel', class {
        close() {}
        postMessage(payload: unknown) { messages.push(payload); }
    });
    vi.stubGlobal('window', page);
    vi.stubGlobal('location', new URL(origin));
    const scenario = createApiScenario();
    const context = fixtureSessionContext(scenario);
    const store = new Map([[userKey, JSON.stringify(scenario.user)]]);
    vi.stubGlobal('localStorage', {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
        removeItem: (key: string) => store.delete(key),
    });
    const fetcher = vi.fn().mockImplementation(async () => Response.json(context));
    vi.stubGlobal('fetch', fetcher);
    const { auth } = await import('../../src/lib/stores/auth.js');
    const { watchSessionChanges } = await import('../../src/lib/household/session-revalidation.js');
    auth.init();
    expect(await auth.checkSession()).toBe(true);
    const stop = watchSessionChanges(auth, () => origin);
    fetcher.mockClear();
    const api = await import('../../src/lib/api/core.js');
    return { api, auth, context, fetcher, messages, page, store, stop };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('ordinary browser account transitions', () => {
    it.each([
        ['logout', '/auth/logout'], ['logoutAll', '/auth/logout-all'], ['signOutEverywhere', '/user/sign-out-everywhere'],
    ] as const)('binds %s once and publishes only an origin and nonce', async (action, path) => {
        const { auth, context, fetcher, messages, store, stop } = await setup();
        await auth[action]();
        expect(fetcher).toHaveBeenCalledOnce();
        const [url, options] = fetcher.mock.calls[0];
        expect(url).toBe('/api/v1' + path);
        expect(options.headers['X-Duskcue-Session']).toBe(context.session_id);
        expect(options.redirect).toBe('error');
        expect(options.method).toBe('POST');
        expect(get(auth).isAuthenticated).toBe(false);
        expect(store.has(userKey)).toBe(false);
        const posted = { origin, nonce: expect.stringMatching(/^account\.[a-f0-9]{32}$/) };
        expect(messages).toEqual([posted]);
        expect(JSON.parse(store.get(notice)!)).toEqual(posted);
        stop();
    });

    it('leaves the newer same-user cache intact when a late logout settles', async () => {
        const { auth, fetcher, store, messages, stop } = await setup();
        const gate = hold();
        fetcher.mockImplementationOnce(async () => { await gate.pending; return Response.json({}); });
        const work = auth.logout();
        const later = store.get(userKey)!;
        store.set(marker, 'account.later');
        store.set(userKey, later);
        gate.release();
        await work;
        expect(store.get(userKey)).toBe(later);
        expect(get(auth).isAuthenticated).toBe(false);
        expect(messages).toEqual([]);
        stop();
    });

    it('does not erase the cache on a server-rejected stale logout even without a changed marker', async () => {
        const { auth, fetcher, store, stop } = await setup();
        const current = store.get(userKey)!;
        fetcher.mockResolvedValueOnce(Response.json({ status: 401, title: 'AUTH_005' }, { status: 401 }));
        await auth.logout();
        expect(get(auth).isAuthenticated).toBe(false);
        expect(fetcher).toHaveBeenCalledOnce();
        expect(store.get(userKey)).toBe(current);
        stop();
    });

    it('keeps the old shell unavailable when an account change was missed during page suspension', async () => {
        const { auth, fetcher, page, store, stop } = await setup();
        page.dispatchEvent(new Event('pagehide'));
        store.set(marker, 'account.while-away');
        fetcher.mockResolvedValueOnce(new Response(null, { status: 503 }));
        page.dispatchEvent(new Event('pageshow'));
        expect(get(auth).account_pending).toBe(true);
        await vi.waitFor(() => expect(get(auth).isAuthenticated).toBe(false));
        expect(fetcher).toHaveBeenCalledOnce();
        expect(store.has(userKey)).toBe(true);
        stop();
    });

    it('cancels even profile-independent reads and refuses a missed-notice mutation until verified', async () => {
        const { api, auth, context, fetcher, store, stop } = await setup();
        const old = hold();
        const checking = hold();
        fetcher.mockImplementationOnce(async () => { await old.pending; return Response.json({ items: [] }); })
            .mockImplementationOnce(async () => { await checking.pending; return Response.json(context); });
        const read = api.get('/profiles', {}, { profileScoped: false });
        const signal = fetcher.mock.calls[0][1].signal;
        store.set(marker, 'account.changed');
        await expect(api.post('/notifications/read-all')).rejects.toMatchObject({ name: 'AbortError' });
        expect(signal.aborted).toBe(true);
        expect(get(auth).account_pending).toBe(true);
        await expect(api.post('/profiles/parent-unlock', {}, { profileScoped: false })).rejects.toMatchObject({ name: 'AbortError' });
        old.release();
        await expect(read).rejects.toMatchObject({ name: 'AbortError' });
        checking.release();
        await vi.waitFor(() => expect(get(auth).account_pending).toBe(false));
        expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/api/v1/profiles', '/api/v1/auth/session-context']);
        expect(fetcher.mock.calls[1][1].headers['X-Duskcue-Session']).toBeUndefined();
        stop();
    });

    it('uses a mismatched session response to verify once and never repeats the write', async () => {
        const { api, auth, context, fetcher, store, stop } = await setup();
        fetcher.mockResolvedValueOnce(Response.json({ status: 401, title: 'AUTH_005' }, { status: 401 }))
            .mockResolvedValueOnce(Response.json({ ...context, session_id: crypto.randomUUID() }));
        await expect(api.post('/notifications/read-all')).rejects.toMatchObject({ status: 401 });
        await vi.waitFor(() => expect(get(auth).isAuthenticated).toBe(false));
        expect(store.has(userKey)).toBe(true);
        expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/api/v1/notifications/read-all', '/api/v1/auth/session-context']);
        stop();
    });

    it('fails closed on unavailable authority after resuming a tab that missed the change', async () => {
        const { api, auth, fetcher, page, store, stop } = await setup();
        store.set(marker, 'account.changed');
        fetcher.mockResolvedValueOnce(new Response(null, { status: 503 }));
        page.dispatchEvent(new Event('focus'));
        page.dispatchEvent(new Event('focus'));
        await vi.waitFor(() => expect(get(auth).isAuthenticated).toBe(false));
        await expect(api.get('/profiles')).rejects.toMatchObject({ name: 'AbortError' });
        expect(store.has(userKey)).toBe(true);
        expect(fetcher).toHaveBeenCalledOnce();
        stop();
    });

    it.each(['setup', 'loginWithPassword', 'loginWithInvite', 'finishWebauthnAuth', 'authenticateWithReauthCode'] as const)(
        'signals %s after a response without broadcasting credentials', async (method) => {
            const { messages, store, fetcher, stop } = await setup();
            const api = await import('../../src/lib/api/auth.js');
            fetcher.mockResolvedValueOnce(Response.json({ session_token: 'sensitive-fixture-response' }));
            await api[method]({ password: 'sensitive-fixture-input' }, 'test-challenge');
            expect(fetcher).toHaveBeenCalledOnce();
            expect(fetcher.mock.calls[0][1].headers['X-Duskcue-Session']).toBeUndefined();
            expect(messages).toEqual([{ origin, nonce: expect.stringMatching(/^account\.[a-f0-9]{32}$/) }]);
            expect(JSON.parse(store.get(notice)!)).toEqual(messages[0]);
            expect(store.get(marker)).toBe(JSON.parse(store.get(notice)!).nonce);
            stop();
        },
    );

    it('signals an ambiguous login once and leaves refused credentials alone', async () => {
        const { messages, fetcher, stop } = await setup();
        const { loginWithPassword } = await import('../../src/lib/api/auth.js');
        fetcher.mockResolvedValueOnce(Response.json({ status: 401, title: 'AUTH_001' }, { status: 401 }));
        await expect(loginWithPassword({})).rejects.toMatchObject({ status: 401 });
        expect(messages).toHaveLength(0);
        fetcher.mockRejectedValueOnce(new TypeError('response lost'));
        await expect(loginWithPassword({})).rejects.toMatchObject({ status: 0 });
        expect(messages).toHaveLength(1);
        expect(fetcher).toHaveBeenCalledTimes(2);
        stop();
    });

    it('coalesces marker discovery with both delayed notices and discards superseded expiry', async () => {
        const { auth, context, fetcher, store, page, stop } = await setup();
        const gate = hold();
        fetcher.mockImplementationOnce(async () => {
            await gate.pending;
            return Response.json({ status: 401, title: 'AUTH_005' }, { status: 401 });
        });
        const send = (nonce: string) => page.dispatchEvent(Object.assign(new Event('storage'), {
            key: notice, newValue: JSON.stringify({ origin, nonce }),
        }));
        store.set(marker, 'account.first');
        page.dispatchEvent(new Event('focus'));
        send('account.first');
        send('account.first');
        expect(fetcher).toHaveBeenCalledOnce();
        store.set(marker, 'account.second');
        send('account.second');
        gate.release();
        await vi.waitFor(() => expect(get(auth).account_pending).toBe(false));
        expect(get(auth).user.id).toBe(context.user_id);
        expect(store.has(userKey)).toBe(true);
        expect(fetcher).toHaveBeenCalledTimes(2);
        stop();
    });
});
