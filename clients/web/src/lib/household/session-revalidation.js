/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { listenSessionChanges } from './session-sync.js';
import { browserAccount } from './browser-account.js';

export function watchSessionChanges(auth, readOrigin, startup = null) {
    let active = null;
    let draining = false;
    let paused = false;
    let releaseHidden;
    let disposed = false;
    let lastAccountNotice = null;

    async function drain() {
        draining = true;
        try {
            while (active) {
                const task = active;
                let verified = false;
                let superseded = false;
                try {
                    const proof = auth.credentialWork();
                    if (proof) await proof.catch(() => {});
                    if (active !== task || !auth.isCurrent(task.lease, true)) continue;
                    const result = await auth.checkSession({
                        revalidate: true,
                        expectedContext: { serverOrigin: task.lease.origin, userId: task.lease.userId },
                        signal: task.controller.signal,
                    });
                    verified = result.status === 'valid' && result.isCurrent();
                    superseded = result.status === 'superseded';
                } catch {
                    verified = false;
                } finally {
                    if (active === task) {
                        active = null;
                        task.finish(verified, superseded);
                    }
                }
            }
        } finally {
            draining = false;
        }
    }

    function refresh(local = false, nonce = '') {
        if (disposed || paused || local) return;
        const lease = auth.capture();
        const account = nonce.startsWith('account.');
        if (account && (lease.context?.transport === 'bearer' || readOrigin() !== globalThis.location?.origin)) return;
        if (account && nonce !== 'account.check') {
            if (lastAccountNotice === nonce) return;
            lastAccountNotice = nonce;
        }
        const finish = auth.suspendForSessionNotice(account);
        if (!finish) {
            startup?.invalidate();
            return;
        }
        const previous = active;
        active = { lease: auth.capture(), finish, controller: new AbortController() };
        previous?.controller.abort();
        if (!draining) void drain();
    }

    let stop = listenSessionChanges(readOrigin, refresh);
    const stopAccount = browserAccount.watch((marker) => refresh(false, marker?.startsWith('account.') ? marker : 'account.check'));

    function retire() {
        stop();
        const task = active;
        active = null;
        task?.controller.abort();
        task?.finish(false);
    }

    function hide() {
        if (paused || disposed) return;
        paused = true;
        startup?.hide();
        retire();
        releaseHidden = auth.suspendForSessionNotice();
    }

    function show() {
        if (!paused || disposed) return;
        paused = false;
        stop = listenSessionChanges(readOrigin, refresh);
        startup?.show();
        refresh(false, browserAccount.check() ? '' : 'account.check');
        releaseHidden?.(false);
        releaseHidden = null;
    }

    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', show);
    return () => {
        if (disposed) return;
        disposed = true;
        stopAccount();
        window.removeEventListener('pagehide', hide);
        window.removeEventListener('pageshow', show);
        if (!paused) retire();
        releaseHidden?.(false);
    };
}
