/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { createApiScenario } from '../fixtures/api.js';
import { fixtureSessionContext } from '../fixtures/household.js';
import { bindSessionEvents } from '../../src/lib/events/session.js';
import { watchSessionChanges } from '../../src/lib/household/session-revalidation.js';

const read = vi.hoisted(() => vi.fn());
vi.mock('../../src/lib/api/auth.js', () => ({ getSessionContext: read }));
const origin = 'https://viewing.invalid';
const key = 'duskcue_session_context_notice';

function pending() {
    let resolve!: (value: unknown) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise((accept, fail) => { resolve = accept; reject = fail; });
    return { promise, resolve, reject };
}

async function setup() {
    vi.resetModules();
    read.mockReset();
    const page = new EventTarget();
    const closed = vi.fn();
    let channel;
    vi.stubGlobal('BroadcastChannel', class {
        close = closed;
        postMessage() {}
        constructor() { channel = this; }
    });
    vi.stubGlobal('window', page);
    vi.stubGlobal('location', new URL(origin));
    const scenario = createApiScenario();
    const storage = new Map([['duskcue_user', JSON.stringify(scenario.user)]]);
    vi.stubGlobal('localStorage', {
        getItem: (name: string) => storage.get(name) || null,
        setItem: (name: string, value: string) => storage.set(name, value),
        removeItem: (name: string) => storage.delete(name),
    });
    const { auth } = await import('../../src/lib/stores/auth.js');
    const before = fixtureSessionContext(scenario);
    scenario.household.revision = '1';
    const after = fixtureSessionContext(scenario);
    read.mockResolvedValueOnce(before).mockResolvedValue(after);
    auth.init();
    expect(await auth.checkSession()).toBe(true);
    const events = { connect: vi.fn(), disconnect: vi.fn() };
    const unbind = bindSessionEvents(auth, events, before.user_id, before.profile_id);
    const stop = watchSessionChanges(auth, () => origin);
    const message = channel.onmessage;
    const send = (nonce: string, source = origin) => message({ data: { origin: source, nonce } });
    const store = (nonce: string) => page.dispatchEvent(Object.assign(new Event('storage'), {
        key, newValue: JSON.stringify({ origin, nonce }),
    }));
    return { auth, events, send, store, stop, unbind, closed, before, after };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('cross-tab session notices', () => {
    it('retires the old binding once when a direct context read detects changed credentials', async () => {
        const { auth, events, stop, unbind } = await setup();
        await auth.readContext();
        await auth.readContext();
        expect(get(auth).credential_epoch).toBe(1);
        expect(events.disconnect).toHaveBeenCalledOnce();
        expect(events.connect).toHaveBeenCalledTimes(2);
        stop(); unbind();
    });

    it('deduplicates both delivery orders and ignores wrong origins, invalid notices and late callbacks', async () => {
        const { auth, events, send, store, stop, unbind, closed } = await setup();
        send('foreign', 'https://unrelated.invalid');
        send(''); send('x'.repeat(65));
        expect(read).toHaveBeenCalledOnce();
        store('one'); send('one');
        expect(events.disconnect).toHaveBeenCalledOnce();
        await vi.waitFor(() => expect(events.connect).toHaveBeenCalledTimes(2));
        send('two'); store('two');
        await vi.waitFor(() => expect(events.connect).toHaveBeenCalledTimes(3));
        expect(get(auth).credential_epoch).toBe(1);
        stop(); unbind();
        send('late'); store('late');
        expect(read).toHaveBeenCalledTimes(3);
        expect(closed).toHaveBeenCalledOnce();
    });

    it.each(['success', 'expiry'])('ignores superseded %s even when the earlier read ignores cancellation', async (kind) => {
        const { auth, events, send, stop, unbind, before, after } = await setup();
        const old = pending();
        const latest = pending();
        read.mockReturnValueOnce(old.promise).mockReturnValueOnce(latest.promise);
        send('one');
        const signal = read.mock.calls[1][0];
        send('two');
        expect(signal.aborted).toBe(true);
        if (kind === 'success') old.resolve(before);
        else old.reject({ status: 401 });
        await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(3));
        expect(get(auth).isAuthenticated).toBe(true);
        expect(events.connect).toHaveBeenCalledOnce();
        latest.resolve(after);
        await vi.waitFor(() => expect(events.connect).toHaveBeenCalledTimes(2));
        expect(auth.capture().context).toEqual(after);
        expect(events.disconnect).toHaveBeenCalledOnce();
        stop(); unbind();
    });

    it('cannot revive a stream with a read begun before the notice or a failed recheck', async () => {
        const { auth, events, send, stop, unbind, before } = await setup();
        const old = pending();
        read.mockReturnValueOnce(old.promise).mockRejectedValueOnce({ status: 503 });
        const checking = auth.readContext();
        send('external');
        await vi.waitFor(() => expect(get(auth).credential_uncertain).toBe(true));
        old.resolve(before);
        await expect(checking).rejects.toMatchObject({ name: 'AbortError' });
        auth.clearError();
        expect(events.connect).toHaveBeenCalledOnce();
        await auth.readContext();
        expect(events.connect).toHaveBeenCalledTimes(2);
        stop(); unbind();
    });

    it('defers a distinct notice during local owner proof until retained adoption completes', async () => {
        const { auth, events, send, stop, unbind, before, after } = await setup();
        const proof = pending();
        const completion = auth.replaceSession(() => proof.promise, before);
        send('external');
        expect(read).toHaveBeenCalledOnce();
        const latest = pending();
        read.mockResolvedValueOnce(after).mockReturnValueOnce(latest.promise);
        proof.resolve({ context: after, expires_at: new Date(Date.now() + 300_000).toISOString() });
        await completion;
        await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(3));
        expect(events.connect).toHaveBeenCalledOnce();
        latest.resolve(after);
        await vi.waitFor(() => expect(events.connect).toHaveBeenCalledTimes(2));
        stop(); unbind();
    });

    it('keeps only the newest pending notice while an aborted read settles', async () => {
        const { auth, events, send, stop, unbind, before } = await setup();
        const slow = pending();
        read.mockReturnValueOnce(slow.promise);
        send('oldest');
        for (let i = 0; i < 100; i++) send('notice-' + i);
        expect(read).toHaveBeenCalledTimes(2);
        slow.resolve(before);
        await vi.waitFor(() => expect(events.connect).toHaveBeenCalledTimes(2));
        expect(read).toHaveBeenCalledTimes(3);
        expect(get(auth).credential_epoch).toBe(1);
        stop(); unbind();
    });

    it('holds a hidden document through local adoption and verifies once on return', async () => {
        const { auth, events, stop, unbind, before, after } = await setup();
        const proof = pending();
        const completion = auth.replaceSession(() => proof.promise, before);
        window.dispatchEvent(new Event('pagehide'));
        proof.resolve({ context: after, expires_at: new Date(Date.now() + 300_000).toISOString() });
        await completion;
        expect(events.connect).toHaveBeenCalledOnce();
        window.dispatchEvent(new Event('pageshow'));
        window.dispatchEvent(new Event('pageshow'));
        await vi.waitFor(() => expect(events.connect).toHaveBeenCalledTimes(2));
        expect(read).toHaveBeenCalledTimes(3);
        stop(); unbind();
    });

    it('clears expired sessions and never adopts another session from an external notice', async () => {
        for (const expired of [true, false]) {
            const { auth, events, send, stop, unbind, after } = await setup();
            if (expired) read.mockRejectedValueOnce({ status: 401 });
            else read.mockResolvedValueOnce({ ...after, session_id: crypto.randomUUID() });
            send('changed');
            await vi.waitFor(() => expect(get(auth).isAuthenticated).toBe(false));
            expect(events.connect).toHaveBeenCalledOnce();
            expect(events.disconnect).toHaveBeenCalledOnce();
            stop(); unbind();
        }
    });

    it.each(['success', 'expiry'])('keeps owner proof usable when a manual check precedes late %s', async (kind) => {
        const { auth, events, send, stop, unbind, before, after } = await setup();
        const check = pending();
        read.mockReturnValueOnce(check.promise);
        send('pending');
        await auth.readContext();
        expect(events.connect).toHaveBeenCalledOnce();
        if (kind === 'success') check.resolve(before);
        else check.reject({ status: 401 });
        await vi.waitFor(() => expect(get(auth).notice_pending).toBe(false));
        expect(auth.capture().context).toEqual(after);
        expect(get(auth).loading).toBe(false);
        expect(get(auth).isAuthenticated).toBe(true);
        expect(events.connect).toHaveBeenCalledTimes(2);
        const refusal = { title: 'OWNER_001' };
        const submit = vi.fn().mockRejectedValue(refusal);
        await expect(auth.replaceSession(submit, after)).rejects.toBe(refusal);
        expect(submit).toHaveBeenCalledOnce();
        stop(); unbind();
    });

    it.each(['success', 'expiry'])('ignores late %s after the local profile changes', async (kind) => {
        const { auth, events, send, stop, unbind, after } = await setup();
        const check = pending();
        read.mockReturnValueOnce(check.promise);
        send('rotated');
        const profile = crypto.randomUUID();
        auth.setUser({ ...get(auth).user, active_profile_id: profile });
        unbind();
        const detach = bindSessionEvents(auth, events, after.user_id, profile);
        if (kind === 'success') check.resolve(after);
        else check.reject({ status: 401 });
        await vi.waitFor(() => expect(get(auth).notice_pending).toBe(false));
        expect(auth.capture().profileId).toBe(profile);
        expect(get(auth).loading).toBe(false);
        expect(events.connect).toHaveBeenCalledOnce();
        read.mockResolvedValueOnce({ ...after, profile_id: profile });
        await auth.readContext();
        expect(events.connect).toHaveBeenCalledTimes(2);
        stop(); detach();
    });

    it('aborts a read on teardown and blocks late publication into a remounted shell', async () => {
        const { auth, events, send, stop, unbind, before, after } = await setup();
        const check = pending();
        read.mockReturnValueOnce(check.promise);
        send('release');
        stop(); unbind();
        expect(read.mock.calls[1][0].aborted).toBe(true);
        const detach = bindSessionEvents(auth, events, before.user_id, before.profile_id);
        check.resolve(after);
        await check.promise;
        expect(auth.capture().context).toEqual(before);
        expect(get(auth).loading).toBe(false);
        expect(events.connect).toHaveBeenCalledOnce();
        detach();
    });
});
