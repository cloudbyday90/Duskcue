// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { createFaultGateway } from './android-fault-gateway.mjs';
import { faultRoute, fixedOrigin } from './android-fault-policy.mjs';
import { createRelayWitness } from './android-relay-witness.mjs';
import { ambientFlags, ambientStages } from './android-ambient-policy.mjs';
import { verifyAmbientStorage } from './android-ambient-storage.mjs';
import { ambientStartLossStage, ambientStartWitnessPath } from './android-ambient-start-loss.mjs';
import { ambientSeekLossStage, ambientSeekWitnessPath } from './android-ambient-seek-loss.mjs';
import { ambientStopLossStage, ambientStopWitnessPath } from './android-ambient-stop-loss.mjs';
import { ambientRenewalLossStage } from './android-ambient-renewal-loss.mjs';

const id = '019a35de-1234-7000-8000-123456789abc';
const root = `/api/v1/playback-commands/${id}`;

test('ambient refusal evidence preserves only a categorical code and context presence', async () => {
    let count = 0;
    const contexts = [];
    const source = await backend((req, res) => {
        contexts.push(req.headers['x-session-context']);
        res.writeHead(409, { 'content-type': 'application/problem+json' });
        res.end(JSON.stringify({ code: count++ === 0 ? 'VOD_COMMAND_002' : 'SENSITIVE_CONTEXT_VALUE', detail: 'fixture-only bound-context' }));
    });
    const gateway = await createFaultGateway({ ...source, token: 'fixture-only' }, { ambientChannels: [id] });
    try {
        for (let index = 0; index < 2; index++) {
            const response = await call(gateway.origin, 'POST', `${root}/configuration`, 'fixture-only', {}, {});
            assert.equal(response.status, 409);
            assert.equal(JSON.parse(response.body).code, index === 0 ? 'VOD_COMMAND_002' : 'SENSITIVE_CONTEXT_VALUE');
        }
        assert.equal(count, 2);
        assert.deepEqual(contexts, ['bound-context', 'bound-context']);
        assert.equal(gateway.trace[0].problemCode, 'VOD_COMMAND_002');
        assert.ok(gateway.trace.every((entry) => entry.contextBound === true && entry.complete && !entry.dropped));
        assert.ok(!Object.hasOwn(gateway.trace[1], 'problemCode'));
        assert.ok(!JSON.stringify(gateway.trace).includes('bound-context'));
        assert.ok(!JSON.stringify(gateway.trace).includes('fixture-only'));
        assert.ok(!JSON.stringify(gateway.trace).includes('SENSITIVE_CONTEXT_VALUE'));
    } finally { await gateway.close(); await source.close(); }
});

test('ambient gateway confines channels and uses verified TLS without changing normal routes', async () => {
    const seen = [];
    const source = await backend((req, res) => { seen.push(req.url); res.setHeader('content-type', 'application/json'); res.end('{}'); });
    const cert = await readFile(new URL('../../clients/mobile/test/fixtures/relay-localhost-cert.pem', import.meta.url));
    const key = await readFile(new URL('../../clients/mobile/test/fixtures/relay-localhost-key.pem', import.meta.url));
    const gateway = await createFaultGateway({ ...source, token: 'fixture-only' }, { ambientChannels: [id], tls: { key, cert } }).catch(async (error) => { await source.close(); throw error; });
    async function secure(path, { trusted = true, hostname = 'localhost' } = {}) {
        return new Promise((resolve, reject) => {
            const outgoing = httpsRequest(gateway.origin + path, { method: 'POST', agent: false,
                ca: trusted ? cert : undefined, servername: hostname, lookup: (_, options, callback) => callback(null, options.all ? [{ address: '127.0.0.1', family: 4 }] : '127.0.0.1', 4),
                headers: { authorization: 'Bearer fixture-only' } }, (incoming) => { incoming.resume(); incoming.on('end', () => resolve(incoming.statusCode)); incoming.on('error', reject); });
            outgoing.on('error', reject); outgoing.end('{}');
        });
    }
    try {
        assert.equal(await secure(`/api/v1/ambient-channels/${id}/next`), 200);
        assert.equal(await secure(`/api/v1/ambient-channels/${id}/next?target=other`), 404);
        assert.equal(await secure(`/api/v1/ambient-channels/${id.replace(/.$/, 'd')}/next`), 404);
        await assert.rejects(secure(`/api/v1/ambient-channels/${id}/next`, { trusted: false }));
        await assert.rejects(secure(`/api/v1/ambient-channels/${id}/next`, { hostname: 'canary.invalid' }));
        assert.deepEqual(seen, [`/api/v1/ambient-channels/${id}/next`]);
        assert.equal(ambientStages.length, 12);
        assert.ok(ambientFlags('ambient-storage').includes('late_unsent_clear'));
        assert.ok(ambientFlags('ambient-scope').includes('release_barrier'));
        assert.equal(ambientStages[0], ambientRenewalLossStage);
        assert.deepEqual(ambientStages.slice(-3), [ambientStartLossStage, ambientSeekLossStage, ambientStopLossStage]);
        assert.ok(!ambientFlags('ambient-cold-retain').includes('confirmed_cleanup'));
        assert.ok(ambientFlags('ambient-cold-restore').includes('confirmed_cleanup'));
        assert.throws(() => ambientFlags('unknown'));
    } finally { await gateway.close(); await source.close(); }
});

test('ambient storage requires a single accepted viewer without output delivery or replay', () => {
    const result = { start: id, output: id.replace(/.$/, 'd') };
    const post = (path, status) => ({ method: 'POST', path, status, complete: true, contextBound: true });
    const first = post('/api/v1/profiles/peer/switch', 200);
    const start = post('/api/v1/playback-commands', 202);
    const next = post('/api/v1/profiles/initial/switch', 200);
    const withdraw = post(`${root}/withdraw`, 202);
    const observed = [{ path: `${root}/settlement`, method: 'GET', complete: true, status: 200 }];
    const actual = [first, start, next, withdraw];
    assert.deepEqual(verifyAmbientStorage(result, actual, observed), result);
    for (const extra of [start, withdraw, post(`${root}/renew`, 200), { path: `${root}/outputs/file`, method: 'GET' }]) {
        assert.throws(() => verifyAmbientStorage(result, [...actual, extra], observed));
    }
    assert.throws(() => verifyAmbientStorage(result, [first, next, start, withdraw], observed));
    assert.throws(() => verifyAmbientStorage(result, actual, []));
    assert.throws(() => verifyAmbientStorage(result, actual, [...observed, start]));
});

test('ambient Start loss requires a matching full 202 and ordered explicit actions', async () => {
    const command = '/api/v1/playback-commands';
    const media = `${root}/outputs/${id}/hls/v/seg_1.m4s`;
    const payload = { protocol: 'duskcue-vod-command/2', request_id: id,
        selection: { playback_mode: 'ambient', ambient_channel_id: id } };
    const observedSettlement = { method: 'GET', path: `${root}/settlement`, complete: true, status: 200 };
    for (const defect of [null, 'wrong-id', 'replay', 'early-status', 'early-media', 'alternate-delivery']) {
        let starts = 0, localProbesForwarded = 0;
        const upstream = await backend((req, res) => {
            if (req.url === command) {
                starts++;
                res.writeHead(202, { location: root });
                res.end(JSON.stringify({ protocol: payload.protocol, status_url: root,
                    request_id: defect === 'wrong-id' ? id.replace(/.$/, 'd') : id }));
                return;
            }
            if (req.url === ambientStartWitnessPath) localProbesForwarded++;
            res.end('{}');
        });
        const gateway = await createFaultGateway({ ...upstream, token: 'fixture-only' }, { ambientChannels: [id] });
        const phase = (phase) => call(gateway.origin, 'POST', ambientStartWitnessPath, 'fixture-only', {}, { phase });
        const read = (path) => call(gateway.origin, 'GET', path);
        const start = () => call(gateway.origin, 'POST', command, 'fixture-only', {}, payload);
        try {
            assert.equal((await phase('check')).status, 404);
            gateway.ambientLoss.arm();
            await assert.rejects(start());
            if (defect === 'replay') await assert.rejects(start());
            if (defect === 'early-status') await read(root);
            if (['wrong-id', 'replay', 'early-status'].includes(defect)) {
                await assert.rejects(phase('check'));
            } else {
                assert.equal((await phase('check')).status, 200);
                await read(root);
                if (defect === 'early-media') {
                    await read(media);
                    await assert.rejects(phase('play'));
                } else {
                    assert.equal((await phase('play')).status, 200);
                    await read(media);
                    const observer = [observedSettlement];
                    if (defect === 'alternate-delivery') {
                        observer.push({ method: 'GET', path: media, complete: true, status: 200 });
                        assert.throws(() => gateway.ambientLoss.verify({ start: id, output: id }, observer));
                    } else {
                        assert.equal(gateway.ambientLoss.verify({ start: id, output: id }, observer), id);
                    }
                }
            }
            assert.equal(starts, 1);
            assert.equal(localProbesForwarded, 0);
            if (defect) assert.throws(() => gateway.ambientLoss.verify({ start: id, output: id }, [observedSettlement]));
        } finally { await gateway.close(); await upstream.close(); }
    }
});

test('ambient seek witness binds one conditional write and two ordered reconciliation attempts', async () => {
    const protocol = 'duskcue-vod-command/2';
    const previous = id.replace(/.$/, '1'), operation = id.replace(/.$/, '2'), output = id.replace(/.$/, '3');
    const command = '/api/v1/playback-commands';
    const opPath = `${root}/operations/${operation}`, configPath = `${root}/configuration`;
    const etag = `"vod-config-${'a'.repeat(64)}"`;
    const mediaPath = `${root}/outputs/${output}/hls/v/seg_1.m4s`;
    const accepted = { protocol, request_id: id, operation_id: operation, status_url: opPath, output_revision: output };
    const payload = { protocol, operation_id: operation, expected_output: previous,
        action: { kind: 'seek', position_ms: 5000 } };
    for (const defect of [null, 'wrong-condition', 'replay', 'stale-parent', 'early-media']) {
        let requests = 0, viewerReads = 0;
        const source = await backend((req, res) => {
            if (req.url === command) res.writeHead(202);
            if (req.url === configPath && req.method === 'GET') {
                res.writeHead(200, { etag });
                return res.end(JSON.stringify({ protocol, request_id: id, output_revision: previous, pending_operation: null }));
            }
            if (req.url === configPath) {
                requests++;
                res.writeHead(202, { location: opPath });
                return res.end(JSON.stringify(accepted));
            }
            if (req.url === opPath) return res.end(JSON.stringify({ ...accepted, status: 'completed' }));
            if (req.url === root) {
                viewerReads++;
                return res.end(JSON.stringify({ request_id: id, status: 'ready',
                    ready: { output_revision: defect === 'stale-parent' && viewerReads === 2 ? previous : output } }));
            }
            res.end('{}');
        });
        const gateway = await createFaultGateway({ ...source, token: 'fixture-only' }, { ambientChannels: [id] });
        const post = (path, body, headers) => call(gateway.origin, 'POST', path, 'fixture-only', headers, body);
        const read = (path) => call(gateway.origin, 'GET', path);
        const phase = (phase) => post(ambientSeekWitnessPath, { phase });
        const verify = () => gateway.ambientSeek.verify({ start: id, operation, previous, output },
            [{ method: 'GET', path: `${root}/settlement`, complete: true, status: 200 }]);
        try {
            gateway.ambientSeek.arm();
            assert.equal((await post(command, {})).status, 202);
            await read(configPath);
            const change = () => post(configPath, payload, { 'if-match': defect === 'wrong-condition' ? '"wrong"' : etag });
            await assert.rejects(change());
            if (defect === 'replay') await assert.rejects(change());
            if (['wrong-condition', 'replay'].includes(defect)) {
                await assert.rejects(phase('check'));
            } else {
                assert.equal((await phase('check')).status, 200);
                await read(opPath);
                assert.equal((await read(root)).status, 503);
                assert.equal((await phase('check-again')).status, 200);
                await read(opPath);
                if (defect === 'stale-parent') await assert.rejects(read(root));
                else assert.equal((await read(root)).status, 200);
                if (defect === 'early-media') await read(mediaPath);
                if (defect) await assert.rejects(phase('play'));
                else {
                    assert.equal((await phase('play')).status, 200);
                    await read(mediaPath);
                    assert.deepEqual(verify(), { start: id, operation, previous, output });
                }
            }
            if (defect) assert.throws(verify);
            assert.equal(requests, 1);
        } finally { await gateway.close(); await source.close(); }
    }
});

test('ambient withdrawal is single-dispatch and settlement requires two explicit checks', async () => {
    const protocol = 'duskcue-vod-command/2';
    const output = id.replace(/.$/, '8');
    const command = '/api/v1/playback-commands';
    const settlement = `${root}/settlement`;
    const media = `${root}/outputs/${output}/hls/source/seg_1.m4s`;
    const start = { request_id: id, protocol, selection: { playback_mode: 'ambient', ambient_channel_id: id } };
    const accepted = { request_id: id, protocol, status_url: settlement, admission_fenced: true,
        preparation_complete: true, parent_released: true, status: 'settled' };
    for (const fault of [null, 'duplicate', 'progress', 'media', 'early', 'wrong-location', 'wrong-id', 'unreleased', 'observer']) {
        let writes = 0;
        const source = await backend((req, res) => {
            if (req.url === command) {
                res.writeHead(202, { location: root });
                return res.end(JSON.stringify({ protocol, request_id: id, status_url: root }));
            }
            if (req.url === `${root}/withdraw`) {
                writes++;
                res.writeHead(202, { location: fault === 'wrong-location' ? root : settlement });
                return res.end(JSON.stringify(accepted));
            }
            if (req.url === settlement) {
                const receipt = { ...accepted };
                if (fault === 'wrong-id') receipt.request_id = output;
                if (fault === 'unreleased') receipt.parent_released = false;
                return res.end(JSON.stringify(receipt));
            }
            res.end('{}');
        });
        const gateway = await createFaultGateway({ ...source, token: 'fixture-only' }, { ambientChannels: [id] });
        const post = (path, body) => call(gateway.origin, 'POST', path, 'fixture-only', {}, body);
        const read = (path) => call(gateway.origin, 'GET', path);
        const phase = (phase) => post(ambientStopWitnessPath, { phase });
        const withdraw = () => post(`${root}/withdraw`, { protocol });
        const observer = [{ path: settlement, method: 'GET', complete: true, status: 200 }];
        const verify = () => gateway.ambientStop.verify({ start: id, output }, observer);
        try {
            assert.equal((await phase('check')).status, 404);
            gateway.ambientStop.arm();
            await post(command, start);
            await read(media);
            await assert.rejects(withdraw());
            if (fault === 'duplicate') await assert.rejects(withdraw());
            else if (fault === 'progress') await assert.rejects(post(`${root}/checkpoint`, {}));
            else if (fault === 'media') await assert.rejects(read(media));
            else if (fault === 'early') await assert.rejects(read(settlement));
            else if (fault === 'wrong-location') await assert.rejects(phase('check'));
            else {
                assert.equal((await phase('check')).status, 200);
                if (fault === 'wrong-id' || fault === 'unreleased') await assert.rejects(read(settlement));
                else {
                    assert.equal((await read(settlement)).status, 503);
                    assert.equal((await phase('check-again')).status, 200);
                    assert.equal((await read(settlement)).status, 200);
                    if (fault === 'observer') observer[0].method = 'POST';
                    else assert.deepEqual(verify(), { start: id, output });
                }
            }
            assert.equal(writes, 1);
            if (fault) assert.throws(verify);
        } finally { await gateway.close(); await source.close(); }
    }
});

test('relay probe is qualification-only, credential-bound and never forwarded as a backend route', async () => {
    let calls = 0, hits = 0;
    const source = await backend((request, response) => { hits++; response.end(); });
    const gateway = await createFaultGateway({ origin: source.origin, token: 'fixture-only' }, { relayWitness: {
        async probe(body, headers) { assert.equal(headers['x-session-context'], 'bound-context'); calls++; return { height: body.height }; },
        path(path) { return path; }, manifest(_, bytes) { return bytes; },
    } });
    try {
        const path = '/api/v1/qualification/relay-output';
        assert.equal((await call(gateway.origin, 'POST', path, 'fixture-only', {}, { height: 720 })).body, '{"height":720}');
        assert.equal((await call(gateway.origin, 'POST', path, 'wrong', {}, {})).status, 401);
        assert.equal((await call(gateway.origin, 'GET', path)).status, 404);
        assert.equal((await call(gateway.origin, 'POST', `${path}?target=outside`, 'fixture-only', {}, {})).status, 404);
        assert.equal(calls, 1); assert.equal(hits, 0);
    } finally { await gateway.close(); await source.close(); }
});

test('generated output probe refuses bad identities/order before issuing any network work', async () => {
    let hits = 0;
    const source = await backend((request, response) => { hits++; response.end(); });
    const witness = createRelayWitness({ origin: source.origin, token: 'fixture-only' }, '.');
    try {
        for (const body of [{}, { start: id, output: id, height: 720 }, { start: id, output: 'other', height: 1080 },
            { start: id, output: id, height: 1080, target: 'https://canary.invalid' }]) {
            await assert.rejects(witness.probe(body, {}, new AbortController().signal), /attribution/);
        }
        assert.equal(hits, 0); assert.equal(witness.probes.length, 0);
    } finally { await witness.close(); await source.close(); }
});
async function backend(handler) {
    const server = createServer(handler);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    return { origin: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve()); server.closeAllConnections();
    }) };
}
function call(origin, method, path, token = 'fixture-only', headers = {}, body) {
    return new Promise((resolve, reject) => {
        const outgoing = request(origin + path, { method, agent: false, headers: { authorization: `Bearer ${token}`, 'x-session-context': 'bound-context', ...headers } }, (incoming) => {
            const parts = [];
            incoming.on('data', (part) => parts.push(part));
            incoming.on('error', reject);
            incoming.on('end', () => resolve({ status: incoming.statusCode, body: Buffer.concat(parts).toString(), headers: incoming.headers }));
        });
        outgoing.on('error', reject);
        outgoing.end(body === undefined ? undefined : JSON.stringify(body));
    });
}

test('scope witness observes real socket cancellation and confines extra credentials and routes', async () => {
    const seen = [];
    const upstream = await backend((req, res) => { seen.push(req.url); res.setHeader('content-type', 'application/json'); res.end('{}'); });
    const gateway = await createFaultGateway({ ...upstream, token: 'fixture-only' }, { scopeTokens: ['fixture-only', 'peer-only'] });
    let held;
    try {
        await call(gateway.origin, 'POST', '/qualification/scope', 'fixture-only', {}, { action: 'arm' });
        held = request(gateway.origin + root, { headers: { authorization: 'Bearer fixture-only' }, agent: false });
        held.on('error', () => {});
        held.end();
        const deadline = Date.now() + 5000;
        while (!JSON.parse((await call(gateway.origin, 'GET', '/qualification/scope')).body).held) {
            assert.ok(Date.now() < deadline); await new Promise((resolve) => setTimeout(resolve, 10));
        }
        const closed = new Promise((resolve) => held.once('close', resolve)); held.destroy(); await closed;
        while (!JSON.parse((await call(gateway.origin, 'GET', '/qualification/scope')).body).cancelled) {
            assert.ok(Date.now() < deadline); await new Promise((resolve) => setTimeout(resolve, 10));
        }
        assert.equal((await call(gateway.origin, 'POST', `/api/v1/profiles/${id}/switch`, 'peer-only')).status, 200);
        assert.equal((await call(gateway.origin, 'GET', '/qualification/scope', 'unapproved')).status, 401);
        assert.equal((await call(gateway.origin, 'POST', '/api/v1/auth/arbitrary', 'peer-only')).status, 404);
        assert.deepEqual(seen, [root, `/api/v1/profiles/${id}/switch`]);
        gateway.verifyScope(0, true);
        assert.ok(!JSON.stringify(gateway.trace).includes('peer-only'));
    } finally { held?.destroy(); await gateway.close(); await upstream.close(); }
});

test('real accepted responses are lost once, without a retry or credential-bearing trace', async () => {
    const seen = [];
    const upstream = await backend((req, res) => {
        seen.push(`${req.method} ${req.url}`);
        assert.equal(req.headers.authorization, 'Bearer fixture-only');
        assert.equal(req.headers['x-session-context'], 'bound-context');
        res.writeHead(req.method === 'POST' ? 202 : 200, { 'content-type': 'application/json' });
        res.end('{"real_upstream":true}');
    });
    const gateway = await createFaultGateway({ ...upstream, token: 'fixture-only' });
    try {
        gateway.arm();
        for (const path of ['/api/v1/playback-commands', `${root}/configuration`, `${root}/renew`, `${root}/withdraw`]) {
            await assert.rejects(call(gateway.origin, 'POST', path));
        }
        assert.equal((await call(gateway.origin, 'GET', `${root}/settlement`)).status, 200);
        gateway.verify();
        assert.equal(seen.length, 5);
        assert.ok(!JSON.stringify(gateway.trace).includes('fixture-only'));
        assert.ok(!JSON.stringify(gateway.trace).includes('bound-context'));
    } finally { await gateway.close(); await upstream.close(); }
    await assert.rejects(call(gateway.origin, 'GET', root));
});

test('fixed route and credential checks refuse traversal, queries, other origins and methods', async () => {
    let hits = 0;
    const upstream = await backend((req, res) => { hits++; res.end('{}'); });
    const gateway = await createFaultGateway({ ...upstream, token: 'fixture-only' });
    try {
        assert.equal((await call(gateway.origin, 'POST', root, 'other')).status, 401);
        for (const path of [`${root}/renew?redirect=yes`, `${root}/../renew`, 'http://example.org/api/v1/playback-commands', `${root}/outputs/${id}/hls/../../manifest.m3u8`]) {
            assert.throws(() => faultRoute('POST', path));
        }
        assert.equal((await call(gateway.origin, 'DELETE', root)).status, 404);
        assert.equal(hits, 0);
        for (const origin of ['https://127.0.0.1:1234', 'http://localhost:1234', 'http://127.0.0.1:1234/', 'http://user@127.0.0.1:1234']) assert.throws(() => fixedOrigin(origin));
    } finally { await gateway.close(); await upstream.close(); }
});

test('redirect is returned unchanged and never followed', async () => {
    let hits = 0;
    const canary = await backend((req, res) => { hits++; res.end('canary'); });
    const upstream = await backend((req, res) => { res.writeHead(302, { location: canary.origin }); res.end(); });
    const gateway = await createFaultGateway({ ...upstream, token: 'fixture-only' });
    try {
        gateway.arm();
        assert.equal((await call(gateway.origin, 'POST', '/api/v1/playback-commands')).status, 302);
        assert.equal(hits, 0);
        assert.equal(gateway.trace[0].dropped, false);
        assert.throws(() => gateway.verify());
    } finally { await gateway.close(); await upstream.close(); await canary.close(); }
});

test('oversized or incomplete response cannot become successful loss evidence', async () => {
    let attempt = 0;
    const upstream = await backend((req, res) => {
        if (++attempt === 1) res.end(Buffer.alloc(32769));
        else { res.writeHead(200, { 'content-length': 20 }); res.write('short'); setImmediate(() => res.destroy()); }
    });
    const gateway = await createFaultGateway({ ...upstream, token: 'fixture-only' });
    try {
        gateway.arm();
        await assert.rejects(call(gateway.origin, 'POST', '/api/v1/playback-commands'));
        await assert.rejects(call(gateway.origin, 'POST', '/api/v1/playback-commands'));
        assert.ok(gateway.trace.every((entry) => !entry.complete && !entry.dropped));
        assert.throws(() => gateway.verify());
    } finally { await gateway.close(); await upstream.close(); }
});

test('capacity refuses a ninth exchange while close observes all pending sockets', async () => {
    let hits = 0;
    let full;
    const ready = new Promise((resolve) => { full = resolve; });
    const upstream = await backend(() => { if (++hits === 8) full(); });
    const gateway = await createFaultGateway({ ...upstream, token: 'fixture-only' });
    const held = Array.from({ length: 8 }, () => call(gateway.origin, 'GET', root).then(() => false, () => true));
    try {
        await ready;
        assert.equal((await call(gateway.origin, 'GET', root)).status, 503);
        assert.equal(hits, 8);
        await gateway.close();
        assert.deepEqual(await Promise.all(held), Array(8).fill(true));
    } finally { await gateway.close(); await upstream.close(); }
});

test('native phase arms renewal loss without changing earlier regular renewal', async () => {
    const upstream = await backend((req, res) => res.end('{}'));
    const gateway = await createFaultGateway({ ...upstream, token: 'fixture-only' });
    try {
        gateway.arm({ deferRenew: true });
        assert.equal((await call(gateway.origin, 'POST', `${root}/renew`)).status, 200);
        gateway.armRenew();
        assert.throws(() => gateway.armRenew());
        for (const path of ['/api/v1/playback-commands', `${root}/configuration`, `${root}/renew`, `${root}/withdraw`]) await assert.rejects(call(gateway.origin, 'POST', path));
        await call(gateway.origin, 'GET', `${root}/settlement`);
        gateway.verify();
    } finally { await gateway.close(); await upstream.close(); }
});

test('streamed media preserves exact range framing and forwards the original range', async () => {
    const upstream = await backend((req, res) => {
        assert.equal(req.headers.range, 'bytes=0-3');
        res.writeHead(206, { 'content-length': 4, 'content-range': 'bytes 0-3/8', 'content-type': 'video/mp4' });
        res.end('data');
    });
    const gateway = await createFaultGateway({ ...upstream, token: 'fixture-only' });
    try {
        const response = await call(gateway.origin, 'GET', `${root}/outputs/${id}/hls/v/init.mp4`, 'fixture-only', { range: 'bytes=0-3' });
        assert.equal(response.status, 206);
        assert.equal(response.body, 'data');
        assert.equal(response.headers['content-range'], 'bytes 0-3/8');
        assert.equal(response.headers['content-length'], '4');
    } finally { await gateway.close(); await upstream.close(); }
});
