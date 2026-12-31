/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 * Licensed under AGPL-3.0. See LICENSE for details.
 */

export function bindSessionEvents(auth, events, userId, profileId, center = null) {
    let activeEpoch = null;
    let releaseFeed;
    let disposed = false;

    function close() {
        if (activeEpoch === null) return;
        activeEpoch = null;
        releaseFeed?.();
        releaseFeed = null;
        events.disconnect();
    }

    const unsubscribe = auth.subscribe((state) => {
        if (disposed) return;
        const eligible = state.isAuthenticated && userId && profileId
            && state.user?.id === userId && state.user.active_profile_id === profileId
            && !state.user.profile_selection_required && !state.credential_pending && !state.credential_uncertain
            && !state.notice_pending && !state.signing_out;
        if (!eligible) return close();
        if (activeEpoch === state.credential_epoch) return;
        close();
        activeEpoch = state.credential_epoch;
        releaseFeed = center?.init(userId);
        events.connect();
    });

    return () => {
        disposed = true;
        unsubscribe();
        close();
    };
}
