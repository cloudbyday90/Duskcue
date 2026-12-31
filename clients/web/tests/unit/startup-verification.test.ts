/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { createApiScenario } from '../fixtures/api.js';
import { fixtureSessionContext } from '../fixtures/household.js';
import { createShellStartup } from '../../src/lib/desktop/startup.js';
import { watchSessionChanges } from '../../src/lib/household/session-revalidation.js';

const read = vi.hoisted(() => vi.fn());
vi.mock('../../src/lib/api/auth.js', () => ({ getSessionContext: read }));

function pending() {
    let resolve!: (value: unknown) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
    return { promise, resolve, reject };
}

async function setup() {
    vi.resetModules();
    read.mockReset();
    const origin = 'https://startup.invalid';
    const scenario = createApiScenario();
    const before = fixtureSessionContext(scenario);
    scenario.household.revision = '1';
    const after = fixtureSessionContext(scenario);
    const storage = new Map([['duskcue_user', JSON.stringify(scenario.user)]]);
    const removeItem = vi.fn((name) => storage.delete(name));
    vi.stubGlobal('localStorage', { getItem: (name: string) => storage.get(name), removeItem });
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('location', new URL(origin));
    vi.stubGlobal('BroadcastChannel', undefined);
    const { auth } = await import('../../src/lib/stores/auth.js');
    const states: boolean[] = [];
    const off = auth.subscribe((state) => states.push(state.isAuthenticated));
    const readSetup = vi.fn(async () => ({ setup_required: false }));
    const onChange = vi.fn();
    const startup = createShellStartup({
        auth, onChange, readSetup, initializeSession: async () => ({ isDesktop: false, requiresServerSelection: false }),
    });
    const stop = watchSessionChanges(auth, () => origin, startup.verification);
    const send = (nonce: string) => window.dispatchEvent(Object.assign(new Event('storage'), {
        key: 'duskcue_session_context_notice', newValue: JSON.stringify({ origin, nonce }),
    }));
    const first = pending();
    const latest = pending();
    read.mockReturnValueOnce(first.promise).mockReturnValueOnce(latest.promise);
    const boot = startup.start();
    await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
    const dispose = () => { startup.dispose(); stop(); off(); };
    return { auth, startup, before, after, states, storage, removeItem, readSetup, onChange, send, first, latest, boot, dispose };
}

afterEach(() => vi.unstubAllGlobals());

describe('browser cookie verification during startup', () => {
    it.each(['success', 'expiry'])('discards old %s, coalesces a burst and waits for current profile evidence', async (kind) => {
        const h = await setup();
        const signal = read.mock.calls[0][0];
        for (let index = 0; index < 100; index++) h.send(String(index));
        expect(signal.aborted).toBe(true);
        expect(read).toHaveBeenCalledOnce();
        if (kind === 'success') h.first.resolve(h.before);
        else h.first.reject({ status: 401 });
        await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
        h.send('99');
        expect(read.mock.calls[1][0].aborted).toBe(false);
        expect(h.states).not.toContain(true);
        expect(h.removeItem).not.toHaveBeenCalled();
        expect(h.readSetup).not.toHaveBeenCalled();
        const current = { ...h.after, profile_id: crypto.randomUUID(), profile_selection_required: true };
        h.latest.resolve(current);
        expect(await h.boot).toMatchObject({ ready: true });
        expect(h.auth.capture().context).toEqual(current);
        expect(get(h.auth).user).toMatchObject({ active_profile_id: current.profile_id, profile_selection_required: true });
        expect(h.readSetup).toHaveBeenCalledOnce();
        expect(read).toHaveBeenCalledTimes(2);
        h.dispose();
    });

    it.each([401, 503, 0])('does not replay or authenticate after current failure %s', async (status) => {
        const h = await setup();
        h.send('new');
        h.first.resolve(h.before);
        await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
        h.latest.reject({ status });
        await h.boot;
        expect(h.states).not.toContain(true);
        expect(get(h.auth)).toMatchObject({ user: null, loading: false, isAuthenticated: false });
        expect(h.storage.has('duskcue_user')).toBe(status !== 401);
        expect(read).toHaveBeenCalledTimes(2);
        h.dispose();
    });

    it.each(['success', 'expiry'])('protects a different cached account against %s', async (kind) => {
        const h = await setup();
        const other = { id: crypto.randomUUID() };
        h.storage.set('duskcue_user', JSON.stringify(other));
        h.send('changed');
        h.first.reject({ status: 401 });
        await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
        if (kind === 'success') h.latest.resolve({ ...h.after, user_id: other.id });
        else h.latest.reject({ status: 401 });
        await h.boot;
        expect(h.states).not.toContain(true);
        expect(h.storage.get('duskcue_user')).toBe(JSON.stringify(other));
        expect(h.removeItem).not.toHaveBeenCalled();
        h.dispose();
    });

    it('holds verification on pagehide until a single pageshow check', async () => {
        const h = await setup();
        window.dispatchEvent(new Event('pagehide'));
        expect(read.mock.calls[0][0].aborted).toBe(true);
        h.first.resolve(h.before);
        await h.first.promise;
        await Promise.resolve();
        expect(read).toHaveBeenCalledOnce();
        expect(h.readSetup).not.toHaveBeenCalled();
        window.dispatchEvent(new Event('pageshow'));
        window.dispatchEvent(new Event('pageshow'));
        await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
        h.latest.resolve(h.after);
        await h.boot;
        expect(h.auth.capture().context).toEqual(h.after);
        h.dispose();
    });

    it('does not authenticate after the tab closes during the replacement read', async () => {
        const h = await setup();
        h.send('rotated');
        h.first.resolve(h.before);
        await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
        h.dispose();
        expect(read.mock.calls[1][0].aborted).toBe(true);
        h.latest.resolve(h.after);
        expect(await h.boot).toBeNull();
        expect(h.states).not.toContain(true);
        expect(h.readSetup).not.toHaveBeenCalled();
        expect(h.auth.capture().context).toBeNull();
    });

    it('hands notices to authenticated revalidation while the setup check is still pending', async () => {
        const h = await setup();
        const gate = pending();
        h.readSetup.mockImplementationOnce(async () => {
            await gate.promise;
            return { setup_required: false };
        });
        h.first.resolve(h.before);
        await vi.waitFor(() => expect(h.readSetup).toHaveBeenCalledOnce());
        h.send('after-auth');
        expect(get(h.auth).notice_pending).toBe(true);
        gate.resolve(null);
        expect(await h.boot).toMatchObject({ ready: true });
        expect(get(h.auth).notice_pending).toBe(true);
        h.latest.resolve(h.after);
        await vi.waitFor(() => expect(get(h.auth).notice_pending).toBe(false));
        expect(h.auth.capture().context).toEqual(h.after);
        expect(read).toHaveBeenCalledTimes(2);
        h.dispose();
    });

    it('cancels a queued replacement when the shell is disposed', async () => {
        const h = await setup();
        h.send('new');
        h.dispose();
        h.first.reject({ status: 401 });
        expect(await h.boot).toBeNull();
        expect(read).toHaveBeenCalledOnce();
        expect(h.removeItem).not.toHaveBeenCalled();
        expect(h.readSetup).not.toHaveBeenCalled();
        expect(get(h.auth).loading).toBe(false);
    });

    it('ignores late startup after a newer boot without overlapping verification', async () => {
        const h = await setup();
        const newer = h.startup.start();
        expect(read.mock.calls[0][0].aborted).toBe(true);
        await Promise.resolve();
        expect(read).toHaveBeenCalledOnce();
        h.first.reject({ status: 401 });
        expect(await h.boot).toBeNull();
        await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
        h.latest.resolve(h.after);
        expect(await newer).toMatchObject({ ready: true });
        expect(h.auth.capture().context).toEqual(h.after);
        expect(h.removeItem).not.toHaveBeenCalled();
        expect(h.readSetup).toHaveBeenCalledOnce();
        h.dispose();
    });
});
