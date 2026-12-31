/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { appendPage, markRead, receive, remove, snapshot } from './feed.js';

const pageSize = 20;

function unread(response) {
    const count = response?.unread_count;
    if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid unread count');
    return count;
}

export function createFeedSession({ userId, api, events, read, set }) {
    const controller = new AbortController();
    const { signal } = controller;
    let revision = 0;
    let deliveries = 0;
    let polling = false;

    function publish(state) {
        if (!signal.aborted) set(state);
    }

    async function refresh() {
        const state = read();
        if (signal.aborted || state.loading || state.loadingMore) return;
        const version = ++revision;
        publish({ ...state, loading: true, error: null });
        try {
            const [list, count] = await Promise.all([
                api.listNotifications({ limit: pageSize }, signal),
                api.getUnreadCount(signal),
            ]);
            if (!signal.aborted && version === revision) publish(snapshot(read(), userId, list, unread(count), state.items));
        } catch {
            if (!signal.aborted && version === revision) {
                publish({ ...read(), loading: false, initialized: true, error: 'Failed to load notifications' });
            }
        }
    }

    async function loadMore() {
        const state = read();
        if (signal.aborted || state.loading || state.loadingMore || !state.hasMore || !state.cursor) return;
        const version = revision;
        publish({ ...state, loadingMore: true, error: null });
        try {
            const list = await api.listNotifications({ limit: pageSize, cursor: state.cursor }, signal);
            if (!signal.aborted && version === revision) publish(appendPage(read(), userId, list));
        } catch {
            if (!signal.aborted && version === revision) {
                publish({ ...read(), loadingMore: false, error: 'Failed to load more notifications' });
            }
        }
    }

    async function refreshUnreadCount() {
        if (signal.aborted || polling || read().loading) return;
        const version = revision;
        const received = deliveries;
        polling = true;
        try {
            const count = unread(await api.getUnreadCount(signal));
            if (!signal.aborted && version === revision && received === deliveries) publish({ ...read(), unreadCount: count });
        } catch {
        } finally { polling = false; }
    }

    async function mutate(request, apply) {
        signal.throwIfAborted();
        const result = await request();
        signal.throwIfAborted();
        revision++;
        publish({ ...apply(read()), loading: false, loadingMore: false, error: null });
        return result;
    }

    function start() {
        const unsubscribe = events.on('notification', (payload) => {
            if (signal.aborted || typeof payload?.id !== 'string' || !payload.id
                || (payload.user_id !== undefined && payload.user_id !== userId)
                || read().items.some((item) => item.id === payload.id)) return;
            deliveries++;
            publish(receive(read(), payload));
        });
        const timer = setInterval(refreshUnreadCount, 60_000);
        return () => {
            controller.abort();
            clearInterval(timer);
            unsubscribe();
        };
    }

    return {
        signal, start, refresh, loadMore, refreshUnreadCount,
        markRead: (id) => mutate(() => api.markNotificationRead(id, signal), (state) => markRead(state, new Set([id]), false)),
        remove: (id) => mutate(() => api.deleteNotification(id, signal), (state) => remove(state, (item) => item.id === id)),
        async markAllRead() {
            const ids = new Set(read().items.map((item) => item.id));
            const result = await mutate(() => api.markAllRead(signal), (state) => markRead(state, ids, true));
            return result?.marked_read ?? 0;
        },
        async deleteRead() {
            const ids = new Set(read().items.filter((item) => item.is_read).map((item) => item.id));
            const result = await mutate(() => api.deleteReadNotifications(signal), (state) => remove(state, (item) => ids.has(item.id)));
            return result?.deleted ?? 0;
        },
    };
}
