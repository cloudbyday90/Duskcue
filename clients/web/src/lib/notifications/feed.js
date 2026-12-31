/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

export function emptyFeed(session = null) {
    return {
        session, items: [], unreadCount: 0, cursor: null, hasMore: false,
        loading: false, loadingMore: false, initialized: false, error: null,
    };
}

function unique(items) {
    const ids = new Set();
    return items.filter(({ id }) => {
        if (ids.has(id)) return false;
        ids.add(id);
        return true;
    });
}

function listing(response, userId) {
    const items = Array.isArray(response) ? response : response?.items;
    if (!Array.isArray(items) || items.some((item) => typeof item?.id !== 'string' || !item.id
        || item.user_id !== userId)) throw new Error('Invalid notification list');
    const cursor = typeof response.cursor === 'string' && response.cursor ? response.cursor : null;
    return { items, cursor, hasMore: !!cursor && response.has_more === true };
}

export function snapshot(state, userId, list, count, previous) {
    const page = listing(list, userId);
    const prior = new Set(previous.map(({ id }) => id));
    const received = state.items.filter(({ id }) => !prior.has(id));
    const items = unique([...received, ...page.items]);
    return {
        ...state, ...page, items,
        unreadCount: received.length ? Math.max(count, items.filter((item) => !item.is_read).length) : count,
        loading: false, initialized: true, error: null,
    };
}

export function appendPage(state, userId, list) {
    const page = listing(list, userId);
    return { ...state, ...page, items: unique([...state.items, ...page.items]), loadingMore: false };
}

export function receive(state, payload) {
    const item = {
        id: payload.id,
        notification_type: payload.notification_type,
        category: payload.category,
        priority: payload.priority,
        title: payload.title || '',
        body: payload.body || '',
        link: payload.link || null,
        related_item_type: payload.related_item_type || null,
        related_item_id: payload.related_item_id || null,
        is_read: false,
        read_at: null,
        created_at: payload.created_at || new Date().toISOString(),
    };
    return { ...state, items: [item, ...state.items], unreadCount: state.unreadCount + 1 };
}

export function markRead(state, ids, all) {
    const now = new Date().toISOString();
    let changed = 0;
    const items = state.items.map((item) => {
        if (item.is_read || !ids.has(item.id)) return item;
        changed++;
        return { ...item, is_read: true, read_at: now };
    });
    const unreadCount = all ? items.filter((item) => !item.is_read).length : Math.max(0, state.unreadCount - changed);
    return { ...state, items, unreadCount };
}

export function remove(state, matches) {
    const items = state.items.filter((item) => !matches(item));
    const unread = state.items.filter((item) => !item.is_read && matches(item)).length;
    return { ...state, items, unreadCount: Math.max(0, state.unreadCount - unread) };
}
