/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { accountRevision } from './session-sync.js';

export function createBrowserAccount(readRevision = accountRevision) {
    let active;
    let verify;
    let blocked = false;

    function retire() {
        if (!active) return;
        const previous = active;
        active = null;
        blocked = true;
        previous.controller.abort();
    }

    function accept(context) {
        if (context?.transport !== 'cookie') return;
        const revision = readRevision();
        if (active?.id === context.session_id && active.revision === revision) return;
        retire();
        active = { id: context.session_id, revision, controller: new AbortController() };
        blocked = false;
    }

    function check() {
        const marker = active && readRevision();
        if (active && active.revision !== marker) {
            retire();
            verify?.(marker);
            return false;
        }
        return !blocked;
    }

    function capture() {
        if (!check()) throw new DOMException('Account changed', 'AbortError');
        const owner = active;
        if (!owner) return null;
        return {
            id: owner.id,
            signal: owner.controller.signal,
            ensure() {
                if (owner !== active || !check()) throw new DOMException('Account changed', 'AbortError');
            },
            expired() {
                if (owner !== active || !verify) return;
                retire();
                verify();
            },
        };
    }

    function watch(refresh) {
        verify = refresh;
        const resume = () => check();
        window.addEventListener('focus', resume);
        window.addEventListener('pageshow', resume);
        globalThis.document?.addEventListener('visibilitychange', resume);
        return () => {
            window.removeEventListener('focus', resume);
            window.removeEventListener('pageshow', resume);
            globalThis.document?.removeEventListener('visibilitychange', resume);
            if (verify === refresh) {
                verify = null;
                retire();
            }
        };
    }

    return { accept, retire, check, capture, watch };
}

export const browserAccount = createBrowserAccount();
