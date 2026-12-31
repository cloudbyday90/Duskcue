/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { get, writable } from 'svelte/store';
import { bindSessionEvents } from '../../src/lib/events/session.js';
import { emptyFeed } from '../../src/lib/notifications/feed.js';
import { createNotificationView } from '../../src/lib/notifications/view.js';
import { createNotificationCenterStore } from '../../src/lib/stores/notificationCenter.js';
import { notifications } from '../../src/lib/stores/notifications.js';

const ready = { isAuthenticated: true, user: { id: 'a', active_profile_id: 'first' }, credential_epoch: 0 };
const tick = () => vi.advanceTimersByTimeAsync(0);
const row = (id: string, user_id = 'a') => ({ id, user_id, is_read: false });

function pending() {
    let resolve!: (response: unknown) => void;
    let reject!: (error: Error) => void;
    const response = new Promise((yes, no) => { resolve = yes; reject = no; });
    return { response, resolve, reject };
}

function fixture() {
    const listeners = new Set<(item: ReturnType<typeof row>) => void>();
    const events = {
        connect: vi.fn(), disconnect: vi.fn(),
        on: vi.fn((name, handler) => {
            expect(name).toBe('notification');
            listeners.add(handler);
            return () => listeners.delete(handler);
        }),
    };
    const api = {
        listNotifications: vi.fn().mockResolvedValue({ items: [row('same')], cursor: 'next', has_more: true }),
        getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 1 }),
        markNotificationRead: vi.fn(), markAllRead: vi.fn(),
        deleteNotification: vi.fn(), deleteReadNotifications: vi.fn(),
    };
    const center = createNotificationCenterStore(api as any, events as any);
    const auth = writable(ready);
    const mount = () => bindSessionEvents(auth, events, 'a', 'first', center);
    const state = () => get(center);
    const deliver = (item: ReturnType<typeof row>) => listeners.forEach((listener) => listener(item));
    return { center, auth, events, api, listeners, mount, state, deliver };
}

describe('notification session ownership', () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { notifications.clear(); vi.useRealTimers(); });

    it.each([
        { isAuthenticated: false }, { signing_out: true }, { credential_pending: true },
        { notice_pending: true }, { credential_uncertain: true },
        { user: { ...ready.user, profile_selection_required: true } },
        { user: { ...ready.user, active_profile_id: 'other' } },
        { user: { ...ready.user, id: 'other' } },
    ])('retires immediately on %o and rejects the previous listener after returning', async (change) => {
        const { auth, api, mount, state, listeners, events } = fixture();
        const stop = mount();
        await tick();
        const old = events.on.mock.calls[0][1];
        const signal = api.listNotifications.mock.calls[0][1];
        expect(api.getUnreadCount).toHaveBeenCalledWith(signal);
        expect(state()).toMatchObject({ cursor: 'next', hasMore: true, unreadCount: 1 });
        auth.set({ ...ready, ...change });
        expect(signal.aborted).toBe(true);
        expect(state()).toEqual(emptyFeed());
        expect(listeners.size).toBe(0);
        expect(vi.getTimerCount()).toBe(0);
        auth.set(ready);
        auth.set({ ...ready });
        await tick();
        old(row('stale'));
        expect(state().items).toEqual([row('same')]);
        expect(listeners.size).toBe(1);
        expect(vi.getTimerCount()).toBe(1);
        stop();
        stop();
        expect(state()).toEqual(emptyFeed());
    });

    it('discards ignored aborts on rotation and server remount even for identical IDs', async () => {
        const { auth, mount, api, state, listeners } = fixture();
        const list = pending();
        const count = pending();
        api.listNotifications.mockReturnValueOnce(list.response);
        api.getUnreadCount.mockReturnValueOnce(count.response);
        const stop = mount();
        const original = state().session;
        auth.set({ ...ready, credential_epoch: 1 });
        expect(original.aborted).toBe(true);
        const rotated = state().session;
        stop();
        const detach = mount();
        stop();
        expect(rotated.aborted).toBe(true);
        expect(listeners.size).toBe(1);
        await tick();
        const current = state();
        list.resolve({ items: [row('stale')], cursor: 'old', has_more: true });
        count.resolve({ unread_count: 91 });
        await tick();
        expect(state()).toBe(current);
        expect(api.listNotifications).toHaveBeenCalledTimes(3);
        await vi.advanceTimersByTimeAsync(59_999);
        expect(api.getUnreadCount).toHaveBeenCalledTimes(3);
        await vi.advanceTimersByTimeAsync(1);
        expect(api.getUnreadCount).toHaveBeenCalledTimes(4);
        detach();
        await vi.advanceTimersByTimeAsync(60_000);
        expect(api.getUnreadCount).toHaveBeenCalledTimes(4);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('does not overlap polls or let a late poll overwrite current delivery or another account', async () => {
        const { api, center, state, deliver } = fixture();
        center.init('a');
        await tick();
        const first = pending();
        const second = pending();
        api.getUnreadCount.mockReturnValueOnce(first.response).mockReturnValueOnce(second.response);
        await vi.advanceTimersByTimeAsync(120_000);
        expect(api.getUnreadCount).toHaveBeenCalledTimes(2);
        deliver(row('live'));
        first.resolve({ unread_count: 0 });
        await tick();
        expect(state().unreadCount).toBe(2);
        await vi.advanceTimersByTimeAsync(60_000);
        const signal = api.getUnreadCount.mock.calls[2][0];
        api.listNotifications.mockResolvedValue({ items: [row('same', 'b')] });
        const stop = center.init('b');
        expect(signal.aborted).toBe(true);
        second.resolve({ unread_count: 44 });
        await tick();
        expect(state()).toMatchObject({ items: [row('same', 'b')], unreadCount: 1 });
        stop();
    });

    it.each(['reply', 'error'])('drops a late page %s and clears the old cursor', async (outcome) => {
        const { api, center, state } = fixture();
        const release = center.init('a');
        await tick();
        const page = pending();
        api.listNotifications.mockReturnValueOnce(page.response);
        const work = center.loadMore();
        expect(api.listNotifications).toHaveBeenLastCalledWith({ limit: 20, cursor: 'next' }, state().session);
        expect(state().loadingMore).toBe(true);
        const previous = state().session;
        api.listNotifications.mockResolvedValue({ items: [] });
        const stop = center.init('b');
        release();
        expect(previous.aborted).toBe(true);
        await tick();
        const current = state();
        if (outcome === 'reply') page.resolve({ items: [row('previous')] });
        else page.reject(new Error('private'));
        await work;
        expect(state()).toBe(current);
        expect(state()).toMatchObject({ items: [], cursor: null, error: null, hasMore: false, loadingMore: false });
        stop();
    });

    it.each([
        ['markRead', 'markNotificationRead'], ['remove', 'deleteNotification'],
        ['markAllRead', 'markAllRead'], ['deleteRead', 'deleteReadNotifications'],
    ] as const)('cancels %s without replay or applying a result to a reused ID', async (command, method) => {
        const { api, center, state } = fixture();
        center.init('a');
        await tick();
        const signal = state().session;
        const write = pending();
        api[method].mockReturnValueOnce(write.response);
        const work = center[command]('same');
        expect(api[method].mock.calls[0].at(-1)).toBe(signal);
        const stop = center.init('a');
        await tick();
        const current = state();
        expect(signal.aborted).toBe(true);
        write.resolve({ deleted: 1, marked_read: 1 });
        await expect(work).rejects.toMatchObject({ name: 'AbortError' });
        expect(state()).toBe(current);
        expect(api[method]).toHaveBeenCalledOnce();
        stop();
    });

    it('keeps new delivery through snapshots, duplicate pages and a pending bulk action', async () => {
        const { api, center, deliver, state } = fixture();
        const list = pending();
        api.listNotifications.mockReturnValueOnce(list.response);
        const stop = center.init('a');
        deliver(row('new'));
        deliver(row('new'));
        deliver(row('foreign', 'b'));
        list.resolve({ items: [row('first'), row('first')], cursor: 'page', has_more: true });
        await tick();
        expect(state().unreadCount).toBe(2);
        api.listNotifications.mockResolvedValue({ items: [row('first'), { ...row('read'), is_read: true }] });
        await center.loadMore();
        expect(state().items.map(({ id }) => id)).toEqual(['new', 'first', 'read']);
        const write = pending();
        api.markAllRead.mockReturnValueOnce(write.response);
        const work = center.markAllRead();
        deliver(row('later'));
        write.resolve({ marked_read: 2 });
        expect(await work).toBe(2);
        expect(state().unreadCount).toBe(1);
        await center.deleteRead();
        expect(state().items).toMatchObject([{ id: 'later', is_read: false }]);
        await center.markRead('later');
        expect(state().unreadCount).toBe(0);
        await center.remove('later');
        expect(state().items).toEqual([]);
        stop();
    });

    it.each([row('private', 'b'), { id: 'private' }])('discards a pre-mutation refresh and refuses unverifiable rows %o', async (unverified) => {
        const { api, center, state } = fixture();
        const stop = center.init('a');
        await tick();
        const list = pending();
        api.listNotifications.mockReturnValueOnce(list.response);
        const refresh = center.refresh();
        await center.remove('same');
        list.resolve({ items: [row('same')] });
        await refresh;
        expect(state()).toMatchObject({ items: [], loading: false, unreadCount: 0 });
        api.listNotifications.mockResolvedValue({ items: [unverified] });
        await center.refresh();
        expect(state()).toMatchObject({ error: 'Failed to load notifications', items: [] });
        stop();
        expect(state()).toEqual(emptyFeed());
    });

    it('withdraws only owned feedback and rejects late errors after scope or page disposal', async () => {
        const { center, state, api } = fixture();
        const stop = center.init('a');
        await tick();
        notifications.info('other');
        const view = createNotificationView(state().session);
        const page = createNotificationView(state().session);
        view.success('private');
        page.dispose();
        page.success('stale');
        const write = pending();
        api.markAllRead.mockReturnValueOnce(write.response);
        const work = center.markAllRead().catch(() => view.error('late'));
        stop();
        write.reject(new Error('private'));
        await work;
        expect(view.signal.aborted).toBe(true);
        expect(get(notifications)).toMatchObject([{ message: 'other' }]);
        expect(api.markAllRead).toHaveBeenCalledOnce();
    });
});
