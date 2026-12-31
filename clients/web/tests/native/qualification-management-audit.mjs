// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { managementIds } from '../fixtures/live-tv-management.js';

const expectedOperations = ['control', 'create', 'configure', 'approve_destination', 'approve_destination', 'refresh', 'set_profile_access', 'set_live_limit'];
const statusPath = `/live-tv/households/${managementIds.target}/refresh/status`;
export const draftMarkers = ['review-primary.invalid', 'review-switched.invalid', '192.0.2.101', '192.0.2.102', 'REVIEW_PRIMARY', 'REVIEW_SWITCHED'];

function managementPath(path) {
    return path === '/users' || path.startsWith('/live-tv/households/') || path === '/live-tv/manual-refresh-control'
        || path.startsWith('/household-management/live-tv');
}

export function createManagementAudit(origins, tokens, keyringUrl) {
    if (!/^https?:\/\/ipc\.localhost\/write_session_token$/.test(keyringUrl)) throw new Error('Unexpected native keyring endpoint');
    const keyringWrites = [0, 0];
    const retired = new Map();
    let selected = 0;
    let setup = false;
    let writes = 0;
    let reads = 0;
    let failure;
    let held;
    const blocked = new WeakSet();

    function refuse(reason) {
        failure ??= reason;
        return false;
    }

    function check() {
        if (failure) throw new Error(`Native management audit failed: ${failure}`);
    }

    function inspect(request, headers) {
        if (blocked.has(request)) return false;
        const url = new URL(request.url());
        const path = url.pathname.replace(/^\/api\/v1/, '');
        const bearer = headers.authorization;
        if (bearer?.startsWith('Bearer ')) {
            if (url.origin !== origins[selected]) return refuse('wrong server');
            if (bearer !== `Bearer ${tokens.get(url.origin)}`) {
                if (path === '/events' && retired.has(url.origin) && bearer === `Bearer ${retired.get(url.origin)}`) return true;
                return refuse('foreign credential');
            }
        }
        if (!managementPath(path) && path !== '/auth/session-context' && path !== '/household-management/status') return true;
        if (url.origin !== origins[selected]) return refuse('wrong server');
        if (!tokens.get(url.origin) || bearer !== `Bearer ${tokens.get(url.origin)}`) return refuse('missing credential');
        if (request.method() === 'GET') reads++;
        else if (!setup || ++writes > expectedOperations.length) return refuse('unexpected write');
        return true;
    }

    function keyringWrite(body) {
        let payload;
        try { payload = JSON.parse(body); } catch { return false; }
        const req = payload?.req;
        return req && Object.keys(payload).length === 1 && Object.keys(req).length === 2
            && req.server_origin === origins[selected] && req.token === tokens.get(origins[selected]);
    }

    function observe(request) {
        const { authorization, ...otherHeaders } = request.headers();
        const url = new URL(request.url());
        const body = request.postData() || '';
        const metadata = [url.href, ...Object.values(otherHeaders)].join('\n');
        if (draftMarkers.some((marker) => metadata.includes(marker) || body.includes(marker)) || metadata.includes('tonight-fixture-')) {
            blocked.add(request);
            return refuse('draft or credential on wire');
        }
        if (url.href === keyringUrl) {
            if (request.method() !== 'POST' || authorization || !keyringWrite(body)) return refuse('unexpected keyring write');
            keyringWrites[selected]++;
        } else if (body.includes('tonight-fixture-')) {
            blocked.add(request);
            return refuse('credential in request body');
        }
        if (authorization?.startsWith('Bearer ') && (url.origin !== origins[selected] || !url.pathname.startsWith('/api/v1/'))) {
            blocked.add(request);
            return refuse('unexpected bearer destination');
        }
        return true;
    }

    async function verifyKeyring(read) {
        check();
        const expected = [tokens.get(origins[0]), selected ? tokens.get(origins[1]) : null];
        if (!expected[0] || (selected && !expected[1]) || expected[0] === expected[1]) throw new Error('Invalid fixture credential scope');
        for (const [index, origin] of origins.entries()) {
            if (await read(origin) !== expected[index]) throw new Error('Unexpected credential in native keyring slot');
        }
        return true;
    }

    function beginSetup(label) {
        check();
        if (setup || writes || label !== (selected ? 'switched' : 'primary')) throw new Error('Unexpected native management setup');
        setup = true;
    }

    function finishSetup(management) {
        setup = false;
        check();
        if (writes !== expectedOperations.length || management.writes.length !== writes ||
            !expectedOperations.every((op, i) => management.writes[i].operation === op)) {
            throw new Error('Native management setup writes differ from the expected sequence');
        }
        return writes;
    }

    function switchServer() {
        check();
        if (selected || setup || held || writes !== expectedOperations.length) throw new Error('Unsettled native management switch');
        selected = 1;
        reads = 0;
        writes = 0;
    }

    function holdStatus() {
        check();
        if (held || setup) throw new Error('Native management status already held or setup pending');
        let release;
        const done = new Promise((resolve) => { release = resolve; });
        const gate = { request: null, cancelled: false, done, finish(cancelled) {
            if (held !== gate) return;
            held = undefined;
            gate.cancelled = cancelled;
            release(cancelled);
        } };
        held = gate;
        return {
            get received() { return Boolean(gate.request); },
            get cancelled() { return gate.cancelled; },
            release: () => gate.finish(false),
        };
    }

    return {
        retire(origin) { retired.set(origin, tokens.get(origin)); },
        check, observe, inspect, verifyKeyring, beginSetup, finishSetup, switchServer, holdStatus,
        get keyringWrites() { return keyringWrites[selected]; },
        get reads() { return reads; },
        waitForStatus(request, path) {
            if (!held || path !== statusPath || request.method() !== 'GET') return false;
            if (held.request) return refuse('duplicate pending status');
            held.request = request;
            return held.done;
        },
        requestFailed(request) {
            if (held?.request !== request) return;
            if (request.failure()?.errorText !== 'net::ERR_ABORTED') refuse('status failed without observed abort');
            held.finish(true);
        },
        dispose() {
            held?.finish(true);
            retired.clear();
        },
    };
}
