/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

export function createStartupVerification() {
    let active = null;
    let settling = null;
    let hidden = false;
    let wake = null;

    function invalidate() {
        active?.read?.abort();
    }

    function hide() {
        hidden = true;
        invalidate();
    }

    function show() {
        hidden = false;
        wake?.();
        wake = null;
    }

    function cancel() {
        const task = active;
        active = null;
        task?.read?.abort();
        wake?.();
        wake = null;
    }

    async function verify(auth) {
        cancel();
        const task = { read: null };
        active = task;
        const lease = auth.capture();
        try {
            if (settling) await settling;
            while (active === task && auth.isCurrent(lease, true)) {
                if (hidden) {
                    await new Promise((resolve) => { wake = resolve; });
                    continue;
                }
                task.read = new AbortController();
                const check = auth.checkSession({ signal: task.read.signal });
                settling = check;
                try { await check; }
                finally { if (settling === check) settling = null; }
                if (!task.read.signal.aborted) break;
            }
        } finally {
            if (active === task) active = null;
        }
    }

    return { verify, invalidate, hide, show, cancel };
}
