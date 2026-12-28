// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ambientRenewalWitnessPath, createAmbientRenewalLoss } from './android-ambient-renewal-loss.mjs';

const start = '019a35de-1234-7000-8000-123456789abc';
const output = '019a35de-1234-7000-8000-123456789abd';
const command = '/api/v1/playback-commands';
const viewer = `${command}/${start}`;
const media = `${viewer}/outputs/${output}/hls`;
const protocol = 'duskcue-vod-command/2';
const encode = (value) => Buffer.from(JSON.stringify(value));
const instant = (ms) => new Date(ms).toISOString();

function session(initialMs = 60000) {
    const trace = [];
    let now = 0;
    const witness = createAmbientRenewalLoss(trace, start, () => now);
    function request(method, path, body = {}, reply = {}, status = 200, location, overlap) {
        const entry = { method, path, complete: true, status, contextBound: true };
        trace.push(entry);
        witness.admit(entry);
        overlap?.();
        const outcome = witness.inspect(entry, encode(body), encode(reply), { location });
        if (outcome === 'drop') entry.dropped = true;
        if (outcome === 'unavailable') entry.clientStatus = 503;
        return outcome;
    }
    const receipt = { protocol, request_id: start, status_url: viewer };
    const read = (deadline, extra) => request('GET', viewer, {}, {
        ...receipt, status: 'ready', ready: { output_revision: output }, stream_url: `${media}/manifest.m3u8`,
        observed_at: instant(now), lease_deadline: instant(deadline), ...extra,
    });
    const renew = (extra, overlap) => request('POST', viewer + '/renew', {}, {
        ...receipt, status: 'renewed', observed_at: instant(now), lease_deadline: instant(now + 60000), ...extra,
    }, 200, undefined, overlap);
    const phase = (phase) => witness.witness(encode({ phase }));
    const advance = (ms) => { now += ms; };
    const segment = () => request('GET', media + '/source/seg_0000.m4s');
    assert.equal(witness.route('POST', ambientRenewalWitnessPath), undefined);
    witness.arm();
    assert.equal(witness.route('POST', ambientRenewalWitnessPath).ambientWitness, 'renewal');
    request('POST', command, { protocol, request_id: start, selection: { playback_mode: 'ambient', ambient_channel_id: start } },
        { ...receipt, status: 'preparing', observed_at: instant(now), lease_deadline: instant(initialMs) }, 202, viewer);
    read(60000);
    segment();
    advance(15000);
    return { witness, request, read, renew, phase, advance, segment };
}

test('Start must advertise a positive lease of at most sixty seconds and match its first ready read', () => {
    for (const duration of [0, 59999, 60001]) assert.throws(() => session(duration), /Ambient renewal evidence/);
});

function checked() {
    const f = session();
    assert.equal(f.renew(), 'drop');
    f.phase('check');
    assert.equal(f.read(75000), 'unavailable');
    f.phase('retry');
    f.read(75000);
    return f;
}

test('ambient renewal requires two extended leases, explicit Play and verified retirement on one output', () => {
    const f = checked();
    f.advance(16000);
    f.phase('play');
    f.read(75000);
    f.segment();
    f.advance(15000);
    assert.equal(f.renew(), 'drop');
    f.advance(63000);
    f.phase('expired');
    f.read(0, { status: 'released', ready: null, stream_url: null, lease_deadline: null });
    f.phase('stop');
    const settlement = viewer + '/settlement';
    f.request('POST', viewer + '/withdraw', { protocol },
        { protocol, request_id: start, status_url: settlement, admission_fenced: true }, 202, settlement);
    assert.deepEqual(f.witness.verify({ start, output }, [{ method: 'GET', path: settlement, status: 200, complete: true }]),
        { start, output });
    assert.equal(f.witness.armed, false);
});

test('current output may load during either outstanding renewal but never after the drop', () => {
    const first = session();
    assert.equal(first.renew({}, first.segment), 'drop');
    assert.throws(first.segment, /evidence differs/);

    const resumed = checked();
    resumed.advance(16000);
    resumed.phase('play');
    resumed.read(75000);
    resumed.segment();
    resumed.advance(15000);
    assert.equal(resumed.renew({}, resumed.segment), 'drop');
    assert.throws(resumed.segment, /evidence differs/);
});

test('an outstanding renewal refuses mutations, other revisions and missing context', () => {
    for (const overlap of [
        f => f.renew(),
        f => f.request('POST', viewer + '/checkpoint'),
        f => f.request('GET', media.replace(output, start) + '/source/seg_0001.m4s'),
        f => f.witness.admit({ method: 'GET', path: media + '/source/seg_0001.m4s', contextBound: false }),
    ]) {
        const f = session();
        assert.throws(() => f.renew({}, () => overlap(f)), /evidence differs/);
    }
});

test('ambient renewal rejects wrong viewers, stale deadlines and unconfirmed evidence', () => {
    for (const patch of [{ request_id: output }, { status_url: command }, { status: 'ready' },
        { lease_deadline: instant(60000) }, { lease_deadline: instant(75001) }, { observed_at: 'invalid' }]) {
        assert.throws(() => session().renew(patch), /evidence differs/);
    }
    for (const patch of [{ ready: { output_revision: start } }, { request_id: output }, { lease_deadline: instant(75001) }]) {
        const f = session();
        f.renew();
        f.phase('check');
        assert.throws(() => f.read(75000, patch), /evidence differs/);
    }
});

test('lost renewal prevents mutation replay, early Play, delivery and false expiry', () => {
    for (const attempt of [f => f.renew(), f => f.request('POST', command), f => f.segment(),
        f => f.request('POST', viewer + '/checkpoint'), f => f.phase('play'), f => f.read(75000)]) {
        assert.throws(() => attempt(checked()), /evidence differs/);
    }
    const f = checked();
    f.advance(16000);
    f.phase('play');
    f.read(75000);
    f.segment();
    f.advance(15000);
    f.renew();
    f.phase('expired');
    assert.throws(() => f.read(0, { status: 'released', ready: null, stream_url: null }), /evidence differs/);
});
