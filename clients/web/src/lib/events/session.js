/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

export function bindSessionEvents(auth, events, userId, profileId) {
    let activeEpoch = null;
    let disposed = false;

    function close() {
        if (activeEpoch === null) return;
        activeEpoch = null;
        events.disconnect();
    }

    const unsubscribe = auth.subscribe((state) => {
        if (disposed) return;
        const eligible = state.isAuthenticated && userId && profileId
            && state.user?.id === userId && state.user.active_profile_id === profileId
            && !state.user.profile_selection_required && !state.credential_pending && !state.credential_uncertain
            && !state.notice_pending;
        if (!eligible) return close();
        if (activeEpoch === state.credential_epoch) return;
        close();
        activeEpoch = state.credential_epoch;
        events.connect();
    });

    return () => {
        disposed = true;
        unsubscribe();
        close();
    };
}
