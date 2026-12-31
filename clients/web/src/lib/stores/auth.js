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
import {
    setup as apiSetup,
    loginWithInvite as apiLoginInvite,
    loginWithPassword as apiLoginPassword,
    startWebauthnAuth as apiStartWebauthnAuth,
    finishWebauthnAuth as apiFinishWebauthnAuth,
    logout as apiLogout,
    logoutAll as apiLogoutAll,
    getSessionContext as apiSessionContext,
} from '../api/auth.js';
import { createCredentialReplacement } from '../household/credential-replacement.js';
import { announceSessionChange } from '../household/session-sync.js';
import { invalidateProfileScopedRequests } from '../api/core.js';
import { getDeviceIdentity } from '../device/identity.js';
import { persistDesktopSession, clearDesktopSession, getDesktopSessionScope } from '../desktop/session.js';

const USER_STORAGE_KEY = 'duskcue_user';

function withWebDeviceIdentity(data) {
    const deviceId = getDeviceIdentity();
    if (!deviceId) return data;

    return {
        ...data,
        device_id: data.device_id ?? deviceId,
        device_name: data.device_name ?? (getDesktopSessionScope().isDesktop ? 'Desktop' : 'Web Browser'),
        client_name: data.client_name ?? (getDesktopSessionScope().isDesktop ? 'Duskcue Desktop' : 'Duskcue Web'),
        client_platform: data.client_platform ?? (getDesktopSessionScope().isDesktop ? 'desktop' : 'web'),
    };
}

function createAuthStore() {
    let revision = 0;
    let notice = null;
    let selectionRevision = 0;
    let sessionContext = null;
    let managementWork = () => false;
    const { subscribe, set: setState, update } = writable({
        user: null,
        isAuthenticated: false,
        loading: false,
        error: null,
        credential_epoch: 0,
        credential_pending: false,
        credential_uncertain: false,
        notice_pending: false,
        signing_out: false,
    });

    function set(value) { setState({ credential_epoch: 0, credential_pending: false, credential_uncertain: false, notice_pending: false, signing_out: false, ...value }); }
    function capture() {
        const user = get({ subscribe }).user;
        return { revision, origin: getDesktopSessionScope().server?.origin || globalThis.location?.origin, userId: user?.id, profileId: user?.active_profile_id, context: sessionContext };
    }
    function current(lease, profile = false) {
        const value = capture();
        return value.revision === lease.revision && value.origin === lease.origin && value.userId === lease.userId && (!profile || value.profileId === lease.profileId);
    }
    function publishContext(context) {
        sessionContext = context;
        invalidateProfileScopedRequests();
        update((state) => {
            const user = { ...state.user, active_profile_id: context.profile_id, profile_selection_required: context.profile_selection_required };
            persistUser(user);
            return { ...state, user, credential_epoch: (state.credential_epoch || 0) + 1, credential_uncertain: false };
        });
    }
    const replacement = createCredentialReplacement({
        begin(expected) {
            const lease = capture();
            const state = get({ subscribe });
            if (managementWork() || state.loading || state.notice_pending || !state.isAuthenticated || lease.userId !== expected.user_id || lease.profileId !== expected.profile_id
                || !sessionContext || sessionContext.context_id !== expected.context_id) throw new DOMException('Session context changed', 'AbortError');
            lease.revision = ++revision;
            update((state) => ({ ...state, credential_pending: true }));
            return lease;
        },
        current, persist: persistDesktopSession, readContext: apiSessionContext, publish: publishContext,
        async failed(error, lease, received) {
            if (!received && ['OWNER_001', 'OWNER_002', 'OWNER_003', 'OWNER_004', 'OWNER_005'].includes(error?.title)) return;
            update((state) => ({ ...state, credential_uncertain: true }));
            if (!received && error?.title === 'OWNER_007') return;
            invalidateProfileScopedRequests();
            if (getDesktopSessionScope().isDesktop) {
                try { await clearDesktopSession(lease.origin, () => current(lease)); } catch {}
                if (current(lease)) { persistUser(null); set({ user: null, isAuthenticated: false, loading: false, error: null, credential_epoch: 0, credential_pending: false }); }
            }
        },
        announce: announceSessionChange,
        ended: () => update((state) => ({ ...state, credential_pending: false })),
    });

    function userStorageKey() {
        const scope = getDesktopSessionScope();
        return scope.isDesktop ? scope.server?.origin ? `${USER_STORAGE_KEY}:${encodeURIComponent(scope.server.origin)}` : null : USER_STORAGE_KEY;
    }

    function persistUser(user) {
        if (typeof localStorage === 'undefined') return;
        const key = userStorageKey();
        if (!key) return;
        if (user) {
            const cached = Object.fromEntries(['id', 'username', 'display_name', 'role', 'capabilities', 'has_all_library_access', 'active_profile_id', 'profile_selection_required', 'locale']
                .filter((field) => user[field] !== undefined).map((field) => [field, user[field]]));
            localStorage.setItem(key, JSON.stringify(cached));
        } else {
            localStorage.removeItem(key);
        }
    }

    function restoreUser() {
        if (typeof localStorage === 'undefined') return null;
        const key = userStorageKey();
        if (!key) return null;
        const stored = localStorage.getItem(key);
        if (!stored) return null;
        try {
            const user = JSON.parse(stored);
            return user && typeof user.id === 'string' ? user : null;
        } catch {
            return null;
        }
    }

    async function handleSessionResult(result, expectedRevision, origin) {
        if (revision !== expectedRevision || origin !== getDesktopSessionScope().server?.origin) throw new DOMException('Authentication changed.', 'AbortError');
        await persistDesktopSession(result.session_token, origin, () => revision === expectedRevision && origin === getDesktopSessionScope().server?.origin);
        if (revision !== expectedRevision || origin !== getDesktopSessionScope().server?.origin) throw new DOMException('Authentication changed.', 'AbortError');
        const user = result.user || null;
        const context = await apiSessionContext();
        if (revision !== expectedRevision || origin !== getDesktopSessionScope().server?.origin) throw new DOMException('Authentication changed.', 'AbortError');
        if (context.user_id !== user?.id) throw new Error('Session account changed');
        sessionContext = context;
        try { persistUser(user); } catch (error) {
            await clearDesktopSession(origin, () => revision === expectedRevision && origin === getDesktopSessionScope().server?.origin);
            throw error;
        }
        const previous = get({ subscribe });
        const credential_epoch = previous.isAuthenticated ? previous.credential_epoch + 1 : 0;
        set({ user, isAuthenticated: !!user, credential_epoch, loading: false, error: null });
    }

    return {
        subscribe,
        capture,
        isCurrent: current,
        credentialWork: () => replacement.pending,
        suspendForSessionNotice() {
            if (!get({ subscribe }).isAuthenticated) return null;
            const ticket = { confirmed: null };
            notice = ticket;
            const start = revision;
            update((state) => ({ ...state, notice_pending: true }));
            return (verified, superseded = false) => {
                if (ticket !== notice || !get({ subscribe }).notice_pending) return;
                const confirmed = superseded && ticket.confirmed?.revision === revision
                    && ticket.confirmed.selection === selectionRevision;
                update((state) => ({
                    ...state,
                    notice_pending: false,
                    loading: start === revision || confirmed ? false : state.loading,
                    credential_uncertain: (!verified && !confirmed) || state.credential_uncertain,
                }));
            };
        },
        registerManagementWork(read) { managementWork = read; return () => { if (managementWork === read) managementWork = () => false; }; },
        replaceSession: (submit, expected) => replacement.run(submit, expected),
        async readContext(signal = null) {
            if (replacement.pending) throw new Error('Credential replacement is busy');
            const ticket = notice;
            const selection = selectionRevision;
            const lease = capture();
            const context = await apiSessionContext(signal);
            if (signal?.aborted || ticket !== notice || selection !== selectionRevision || !current(lease, true)) {
                throw new DOMException('Session changed', 'AbortError');
            }
            if (context.user_id !== lease.userId || context.profile_id !== lease.profileId || (sessionContext && sessionContext.session_id !== context.session_id)) throw new Error('Session context changed');
            const changed = sessionContext && sessionContext.context_id !== context.context_id;
            if (changed) { revision += 1; invalidateProfileScopedRequests(); }
            sessionContext = context;
            if (ticket && get({ subscribe }).notice_pending && !context.profile_selection_required) {
                ticket.confirmed = { revision, selection: selectionRevision };
            }
            if (changed || (get({ subscribe }).credential_uncertain && !context.profile_selection_required)) {
                update((state) => ({
                    ...state,
                    credential_epoch: state.credential_epoch + (changed ? 1 : 0),
                    credential_uncertain: state.credential_uncertain && context.profile_selection_required,
                }));
            }
            return { context, lease: capture() };
        },

        init() {
            const cached = restoreUser();
            if (cached) {
                update((s) => ({ ...s, user: cached, isAuthenticated: false }));
            }
        },

        async checkSession({ revalidate = false, expectedContext = null, signal = null } = {}) {
            const ticket = notice;
            const desktop = getDesktopSessionScope();
            const cookieStartup = !revalidate && !desktop.isDesktop;
            const selection = cookieStartup || get({ subscribe }).notice_pending ? selectionRevision : null;
            const confirmed = ticket?.confirmed;
            let expectedRevision = revision;
            if (replacement.pending) return revalidate ? { status: 'unavailable', isCurrent: () => revision === expectedRevision } : false;
            const desktopOrigin = desktop.server?.origin;
            const userId = get({ subscribe }).user?.id || null;
            const origin = desktopOrigin || globalThis.location?.origin;
            const live = () => !signal?.aborted && ticket === notice && revision === expectedRevision
                && (selection === null || (selection === selectionRevision && ticket?.confirmed === confirmed))
                && desktopOrigin === getDesktopSessionScope().server?.origin;
            const current = () => live()
                && (!revalidate || get({ subscribe }).user?.id === userId);
            const outcome = (status, error = null) => ({
                status, error,
                isCurrent: () => live()
                    && (status === 'expired'
                        ? !get({ subscribe }).isAuthenticated && !get({ subscribe }).user
                        : get({ subscribe }).user?.id === userId),
            });
            if (revalidate) {
                let expectedOrigin;
                try { expectedOrigin = new URL(expectedContext?.serverOrigin).origin; } catch {}
                if (!userId || !get({ subscribe }).isAuthenticated || (expectedContext && (expectedContext.userId !== userId || expectedOrigin !== origin))) {
                    return outcome('superseded');
                }
            }
            if (selection === null) update((s) => ({ ...s, loading: true }));
            try {
                if (!revalidate && desktop.isDesktop && (!desktop.server || !desktop.hasToken)) {
                    set({ user: null, isAuthenticated: false, loading: false, error: null });
                    return false;
                }
                const context = await apiSessionContext(signal);
                if (!current()) return revalidate ? outcome('superseded') : false;
                let cached = restoreUser();
                if (cached && (cached.id !== context.user_id || (cookieStartup && cached.id !== userId)
                    || (revalidate && (context.user_id !== userId || (sessionContext && sessionContext.session_id !== context.session_id))))) cached = null;
                if (!cached) {
                    if (revalidate && get({ subscribe }).user?.id === context.user_id && (!sessionContext || sessionContext.session_id === context.session_id)) {
                        cached = get({ subscribe }).user;
                    } else {
                        await clearDesktopSession(desktopOrigin, current);
                        if (!current()) return false;
                        set({ user: null, isAuthenticated: false, loading: false, error: null });
                        return revalidate ? outcome('changed') : false;
                    }
                }
                const changed = sessionContext && sessionContext.context_id !== context.context_id;
                sessionContext = context;
                if (changed) { expectedRevision = ++revision; invalidateProfileScopedRequests(); }
                cached = { ...cached, active_profile_id: context.profile_id, profile_selection_required: context.profile_selection_required };
                update((s) => ({
                    ...s,
                    user: cached,
                    isAuthenticated: true,
                    loading: false,
                    error: null,
                    credential_uncertain: false,
                    credential_epoch: (s.credential_epoch || 0) + (changed ? 1 : 0),
                }));
                if (revalidate && cached.id !== userId) {
                    revision += 1;
                    return outcome('superseded');
                }
                return revalidate ? outcome('valid') : true;
            } catch (err) {
                if (!current()) return revalidate ? outcome('superseded') : false;
                if (revalidate && err.status !== 401) {
                    update((s) => ({ ...s, loading: false, error: err }));
                    return outcome('unavailable', err);
                }
                if (revalidate) {
                    let clearingError = null;
                    try { await clearDesktopSession(desktopOrigin, current); } catch (error) { clearingError = error; }
                    if (!current()) return outcome('superseded');
                    try { persistUser(null); } catch (error) { clearingError ||= error; }
                    set({ user: null, isAuthenticated: false, loading: false, error: clearingError });
                    return outcome('expired', clearingError || err);
                }
                if (err.status === 401) {
                    if (!cookieStartup || restoreUser()?.id === userId) persistUser(null);
                    try { await clearDesktopSession(desktopOrigin, current); } catch (storageError) {
                        if (!current()) return false;
                        set({ user: null, isAuthenticated: false, loading: false, error: storageError });
                        return false;
                    }
                }
                if (!current()) return false;
                set({ user: null, isAuthenticated: false, loading: false, error: err.status === 401 ? null : err });
                return false;
            }
        },

        async setup(data) {
            const expectedRevision = ++revision;
            const origin = getDesktopSessionScope().server?.origin;
            update((s) => ({ ...s, loading: true, error: null }));
            try {
                const result = await apiSetup(data);
                await handleSessionResult(result, expectedRevision, origin);
                return result;
            } catch (err) {
                if (revision === expectedRevision) update((s) => ({ ...s, loading: false, error: err }));
                throw err;
            }
        },

        async loginWithInvite(data) {
            const expectedRevision = ++revision;
            const origin = getDesktopSessionScope().server?.origin;
            update((s) => ({ ...s, loading: true, error: null }));
            try {
                const result = await apiLoginInvite(withWebDeviceIdentity(data));
                await handleSessionResult(result, expectedRevision, origin);
                return result;
            } catch (err) {
                if (revision === expectedRevision) update((s) => ({ ...s, loading: false, error: err }));
                throw err;
            }
        },

        async loginWithPassword(data) {
            const expectedRevision = ++revision;
            const origin = getDesktopSessionScope().server?.origin;
            update((s) => ({ ...s, loading: true, error: null }));
            try {
                const result = await apiLoginPassword(withWebDeviceIdentity(data));
                await handleSessionResult(result, expectedRevision, origin);
                return result;
            } catch (err) {
                if (revision === expectedRevision) update((s) => ({ ...s, loading: false, error: err }));
                throw err;
            }
        },

        async loginWithPasskey(getCredential) {
            const expectedRevision = ++revision;
            const origin = getDesktopSessionScope().server?.origin;
            update((s) => ({ ...s, loading: true, error: null }));
            try {
                const startResult = await apiStartWebauthnAuth({});
                const challengeId = startResult.challenge_id;
                const options = startResult.public_key_options || startResult;
                const credential = await getCredential(options);
                const result = await apiFinishWebauthnAuth(
                    withWebDeviceIdentity({ credential }),
                    challengeId,
                );
                await handleSessionResult(result, expectedRevision, origin);
                return result;
            } catch (err) {
                if (revision === expectedRevision) update((s) => ({ ...s, loading: false, error: err }));
                throw err;
            }
        },

        async logout() {
            const expectedRevision = ++revision;
            update((state) => ({ ...state, signing_out: true }));
            const origin = getDesktopSessionScope().server?.origin;
            try {
                await apiLogout();
            } catch {
            }
            if (revision !== expectedRevision || origin !== getDesktopSessionScope().server?.origin) return;
            persistUser(null);
            let error = null;
            try { await clearDesktopSession(origin, () => revision === expectedRevision && origin === getDesktopSessionScope().server?.origin); } catch (err) { error = err; }
            if (revision === expectedRevision) set({ user: null, isAuthenticated: false, loading: false, error });
        },

        async logoutAll() {
            const expectedRevision = ++revision;
            update((state) => ({ ...state, signing_out: true }));
            const origin = getDesktopSessionScope().server?.origin;
            try {
                await apiLogoutAll();
            } catch {
            }
            if (revision !== expectedRevision || origin !== getDesktopSessionScope().server?.origin) return;
            persistUser(null);
            let error = null;
            try { await clearDesktopSession(origin, () => revision === expectedRevision && origin === getDesktopSessionScope().server?.origin); } catch (err) { error = err; }
            if (revision === expectedRevision) set({ user: null, isAuthenticated: false, loading: false, error });
        },

        clearError() {
            update((s) => ({ ...s, error: null }));
        },

        resetForServerSelection() {
            revision += 1;
            sessionContext = null;
            set({ user: null, isAuthenticated: false, loading: false, error: null });
        },

        setUser(user) {
            const previous = get({ subscribe }).user;
            if (previous?.id !== user?.id) revision += 1;
            if (previous?.active_profile_id !== user?.active_profile_id
                || !!previous?.profile_selection_required !== !!user?.profile_selection_required) selectionRevision += 1;
            persistUser(user);
            update((s) => ({ ...s, user, isAuthenticated: !!user }));
        },
    };
}

export const auth = createAuthStore();

export const isAuthenticated = derived(auth, ($auth) => $auth.isAuthenticated);

export const currentUser = derived(auth, ($auth) => $auth.user);

export const authLoading = derived(auth, ($auth) => $auth.loading);

export const authError = derived(auth, ($auth) => $auth.error);

export const userRole = derived(auth, ($auth) => $auth.user?.role || null);

export const userCapabilities = derived(auth, ($auth) => $auth.user?.capabilities || []);

export function userHasCapability(user, capability) {
    if (!user) return false;
    if (user.role === 'owner') return true;
    return (user.capabilities || []).includes(capability);
}

export function userHasAnyCapability(user, capabilities) {
    return capabilities.some((capability) => userHasCapability(user, capability));
}

export function hasCapability(capability) {
    return derived(auth, ($auth) => userHasCapability($auth.user, capability));
}
