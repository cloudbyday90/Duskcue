// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.


import { describe, expect, it } from 'vitest';
import { managementIds } from '../fixtures/live-tv-management.js';
import { createManagementAudit, draftMarkers } from '../native/qualification-management-audit.mjs';

const keyringUrl = 'http://ipc.localhost/write_session_token';
const origins = ['https://one.invalid', 'https://two.invalid'];
const status = `/live-tv/households/${managementIds.target}/refresh/status`;
const auth = (token = 'first') => ({ authorization: `Bearer ${token}` });

function fixture() {
    const tokens = new Map([[origins[0], 'first'], [origins[1], 'second']]);
    return { tokens, audit: createManagementAudit(origins, tokens, keyringUrl) };
}

function request(path = status, server = 0, method = 'GET', body = '', headers = {}) {
    return { url: () => `${origins[server]}/api/v1${path}`, method: () => method, postData: () => body, headers: () => headers, failure: () => ({ errorText: 'net::ERR_ABORTED' }) };
}

describe('native management audit', () => {
    it('requires the exact IPC command, active origin, current token and shape for keyring writes', () => {
        const { audit, tokens } = fixture();
        const token = 'tonight-fixture-current';
        tokens.set(origins[0], token);
        const payload = { req: { server_origin: origins[0], token } };
        const write = { ...request('', 0, 'POST', JSON.stringify(payload)), url: () => keyringUrl };
        expect(audit.observe(write)).toBe(true);
        expect(audit.keyringWrites).toBe(1);
        expect(audit.observe({ ...write, url: () => origins[0] })).toBe(false);
        expect(audit.observe({ ...write, method: () => 'GET' })).toBe(false);
        expect(audit.observe({ ...write, postData: () => JSON.stringify({ ...payload, extra: true }) })).toBe(false);
        expect(audit.observe({ ...write, postData: () => JSON.stringify({ req: { token, server_origin: origins[1] } }) })).toBe(false);
        expect(audit.observe({ ...write, postData: () => JSON.stringify({ req: { ...payload.req, token: 'old' } }) })).toBe(false);
        expect(audit.keyringWrites).toBe(1);
        expect(() => createManagementAudit(origins, tokens, origins[0])).toThrow('Unexpected native keyring endpoint');
    });

    it('refuses a request to the other allowed server even with that server’s valid token', () => {
        const { audit } = fixture();
        expect(audit.inspect(request(status, 1), auth('second'))).toBe(false);
        expect(audit.inspect(request(), auth())).toBe(true);
        expect(() => audit.check()).toThrow('wrong server');
    });

    it('checks both native slots independently of IPC visibility and refuses a stale secondary slot', async () => {
        const { audit } = fixture();
        expect(audit.keyringWrites).toBe(0);
        await expect(audit.verifyKeyring(async (origin) => origin === origins[0] ? 'first' : null)).resolves.toBe(true);
        await expect(audit.verifyKeyring(async () => 'first')).rejects.toThrow('native keyring slot');
        await expect(audit.verifyKeyring(async () => null)).rejects.toThrow('native keyring slot');
    });

    it('rejects primary traffic after a verified switch', async () => {
        const { audit } = fixture();
        audit.beginSetup('primary');
        const assignment = `/live-tv/households/${managementIds.target}/assignment`;
        const owner = '/household-management/live-tv';
        const changes = [
            ['PUT', '/live-tv/manual-refresh-control', 'control'],
            ['PUT', assignment, 'create'],
            ['PATCH', assignment, 'configure'],
            ['PATCH', assignment, 'approve_destination'],
            ['PATCH', assignment, 'approve_destination'],
            ['POST', status.replace('/status', ''), 'refresh'],
            ['PATCH', owner, 'set_profile_access'],
            ['PATCH', owner, 'set_live_limit'],
        ];
        for (const [method, path] of changes) expect(audit.inspect(request(path, 0, method), auth())).toBe(true);
        expect(audit.finishSetup({ writes: changes.map(([, , operation]) => ({ operation })) })).toBe(8);
        audit.switchServer();
        await expect(audit.verifyKeyring(async (origin) => origin === origins[0] ? 'first' : 'second')).resolves.toBe(true);
        await expect(audit.verifyKeyring(async () => 'second')).rejects.toThrow('native keyring slot');
        expect(audit.inspect(request(status, 1), auth('second'))).toBe(true);
        expect(audit.inspect(request(), auth())).toBe(false);
        expect(() => audit.check()).toThrow('wrong server');
    });

    it('refuses missing and foreign management credentials', () => {
        for (const headers of [{}, auth('second')]) {
            const { audit } = fixture();
            expect(audit.inspect(request(), headers)).toBe(false);
            expect(() => audit.check()).toThrow('credential');
        }
    });

    it('rejects even the preceding same-server bearer after rotation', () => {
        const { audit, tokens } = fixture();
        tokens.set(origins[0], 'rotated');
        expect(audit.inspect(request('/events'), auth())).toBe(false);
        expect(audit.inspect(request('/events'), auth('rotated'))).toBe(true);
        expect(audit.inspect(request('/events'), {})).toBe(false);
        expect(audit.inspect(request('/events', 0, 'POST'), auth('rotated'))).toBe(false);
        expect(audit.inspect(request(), auth('rotated'))).toBe(true);
        expect(audit.inspect(request(), auth())).toBe(false);
        expect(audit.inspect(request('/events'), auth('second'))).toBe(false);
        expect(() => audit.check()).toThrow('foreign credential');
    });

    it('counts a refused write even though the server has no successful receipt', () => {
        const { audit } = fixture();
        expect(audit.inspect(request('/household-management/live-tv', 0, 'PATCH'), auth())).toBe(false);
        expect(() => audit.check()).toThrow('unexpected write');
    });

    it('detects draft values without including them in diagnostics', () => {
        for (const marker of draftMarkers) {
            for (const candidate of [request(`/users?field=${marker}`), request(status, 0, 'PATCH', marker), request(status, 0, 'GET', '', { custom: marker })]) {
                const { audit } = fixture();
                expect(audit.observe(candidate)).toBe(false);
                expect(() => audit.check()).toThrow(/^Native management audit failed: draft or credential on wire$/);
            }
        }
    });

    it('blocks an out-of-place bearer and prevents fixture dispatch of a draft request', () => {
        for (const value of [request('/users?field=tonight-fixture-example'), request('/users', 1, 'GET', '', auth('second')), request('/users', 0, 'GET', '', { custom: draftMarkers[0] })]) {
            const { audit } = fixture();
            expect(audit.observe(value)).toBe(false);
            expect(audit.inspect(value, auth())).toBe(false);
            expect(audit.reads).toBe(0);
        }
    });

    it('distinguishes a connection failure from cancellation', async () => {
        const { audit } = fixture();
        const current = { ...request(), failure: () => ({ errorText: 'net::ERR_FAILED' }) };
        audit.holdStatus();
        const pending = audit.waitForStatus(current, status);
        audit.requestFailed(current);
        await expect(pending).resolves.toBe(true);
        expect(() => audit.check()).toThrow('without observed abort');
    });

    it('releases only the matching pending status and fences old handles', async () => {
        const { audit } = fixture();
        const first = audit.holdStatus();
        expect(audit.waitForStatus(request('/users'), '/users')).toBe(false);
        const delivered = audit.waitForStatus(request(), status);
        expect(first.received).toBe(true);
        first.release();
        await expect(delivered).resolves.toBe(false);
        const second = audit.holdStatus();
        const current = request();
        const cancelled = audit.waitForStatus(current, status);
        first.release();
        audit.requestFailed(request());
        expect(second.cancelled).toBe(false);
        audit.requestFailed(current);
        await expect(cancelled).resolves.toBe(true);
        expect(second.cancelled).toBe(true);
        audit.check();
    });

    it('rejects concurrent holds and drains a pending request at teardown', async () => {
        const { audit } = fixture();
        audit.holdStatus();
        expect(() => audit.holdStatus()).toThrow('already held');
        const pending = audit.waitForStatus(request(), status);
        audit.dispose();
        await expect(pending).resolves.toBe(true);
    });
});
