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

import { writable, derived, get } from 'svelte/store';
import * as api from '../api/notifications.js';
import { events } from './events.js';
import { emptyFeed } from '../notifications/feed.js';
import { createFeedSession } from '../notifications/session.js';

export function createNotificationCenterStore(client = api, source = events) {
    const store = writable(emptyFeed());
    let active = null;

    function shutdown() {
        if (!active) return;
        const previous = active;
        active = null;
        previous.stop();
        store.set(emptyFeed());
    }

    function init(userId) {
        shutdown();
        const session = createFeedSession({ userId, api: client, events: source, read: () => get(store), set: store.set });
        const owner = { ...session, stop: session.start() };
        active = owner;
        store.set(emptyFeed(session.signal));
        void session.refresh();
        return () => {
            if (active === owner) shutdown();
        };
    }

    return {
        subscribe: store.subscribe, init, shutdown, reset: shutdown,
        refresh: () => active?.refresh(),
        loadMore: () => active?.loadMore(),
        refreshUnreadCount: () => active?.refreshUnreadCount(),
        markRead: (id) => active?.markRead(id),
        markAllRead: () => active?.markAllRead(),
        remove: (id) => active?.remove(id),
        deleteRead: () => active?.deleteRead(),
        clearError: () => store.update((state) => ({ ...state, error: null })),
    };
}

export const notificationCenter = createNotificationCenterStore();

export const notificationItems = derived(notificationCenter, ($n) => $n.items);

export const unreadCount = derived(notificationCenter, ($n) => $n.unreadCount);

export const notificationsLoading = derived(notificationCenter, ($n) => $n.loading);

export const notificationsError = derived(notificationCenter, ($n) => $n.error);
