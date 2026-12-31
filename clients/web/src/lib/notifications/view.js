/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { MAX_NOTIFICATIONS, notifications } from '../stores/notifications.js';

export function createNotificationView(session) {
    const controller = new AbortController();
    const { signal } = controller;
    const toasts = new Set();

    function dispose() {
        session.removeEventListener('abort', dispose);
        controller.abort();
        for (const id of toasts) notifications.dismiss(id);
        toasts.clear();
    }

    function announce(kind, message) {
        if (signal.aborted) return;
        toasts.add(notifications[kind](message));
        if (toasts.size > MAX_NOTIFICATIONS) toasts.delete(toasts.values().next().value);
    }

    if (session.aborted) dispose();
    else session.addEventListener('abort', dispose, { once: true });

    return {
        signal, dispose,
        success: (message) => announce('success', message),
        error: (message) => announce('error', message),
    };
}
