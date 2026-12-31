/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

import { initializeDesktopSession, getDesktopSessionScope } from './session.js';
import { getSetupStatus } from '../api/auth.js';
import { createStartupVerification } from '../household/startup-verification.js';

export function createShellStartup({ auth, onChange, initializeSession = initializeDesktopSession, sessionScope = getDesktopSessionScope, readSetup = getSetupStatus }) {
    let generation = 0;
    const verification = createStartupVerification();
    let disposed = false;
    let state = { ready: false, desktop: null, setupRequired: false, error: null };
    function publish(update) { state = { ...state, ...update }; if (!disposed) onChange(state); }

    async function start() {
        if (disposed) return null;
        verification.cancel();
        const token = ++generation;
        const current = () => !disposed && generation === token;
        publish({ ready: false, error: null });
        try {
            const desktop = await initializeSession();
            if (!current()) return null;
            publish({ desktop });
            if (desktop.requiresServerSelection) return state;
            auth.init();
            if (desktop.isDesktop) await auth.checkSession();
            else await verification.verify(auth);
            if (!current()) return null;
            let setupRequired = false;
            try { setupRequired = !!(await readSetup())?.setup_required; } catch {}
            if (!current()) return null;
            publish({ ready: true, setupRequired });
            return state;
        } catch (error) {
            if (current()) publish({ desktop: sessionScope(), error });
            return current() ? state : null;
        }
    }

    return { start, verification, dispose() { disposed = true; generation += 1; verification.cancel(); } };
}
