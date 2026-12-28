// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { goto } from '$app/navigation';
import { match } from '$app/paths';
import { authReturnDestination, internalDestination } from './auth-return.js';

async function resolveLink(destination) {
    if (!destination) return null;
    try {
        const route = await match(destination);
        if (route) return { id: route.id, destination };
    } catch {
        return null;
    }
    return null;
}

export async function followInternalLink(candidate, { afterLogin = false, signal = undefined } = {}) {
    const source = window.location.href;
    const link = await resolveLink(afterLogin ? authReturnDestination(candidate) : internalDestination(candidate));
    if (signal?.aborted || window.location.href !== source) return false;
    const fallback = afterLogin && (!link || link.id === '/auth/login' || link.id === '/auth/setup');
    const destination = fallback ? '/dashboard' : link?.destination;
    if (!destination) return false;
    try {
        await goto(destination);
        return true;
    } catch {
        return false;
    }
}
