// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

export const ambientRenewalLossStage = 'ambient-renewal-loss';
export const ambientRenewalWitnessPath = '/qualification/ambient-renewal-loss';
const root = '/api/v1/playback-commands';
const context = '/api/v1/auth/session-context';
const protocol = 'duskcue-vod-command/2';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function createAmbientRenewalLoss(trace, channel, now = () => performance.now()) {
    let phase = 'idle', failed = false, start, output, deadline, refused, lastDrop, since, mediaFrom;
    const viewer = () => `${root}/${start}`;
    const media = () => `${viewer()}/outputs/${output}/hls/`;
    function require(condition) {
        if (condition && !failed) return;
        failed = true;
        throw new Error('Ambient renewal evidence differs.');
    }
    function decode(bytes) {
        try { return JSON.parse(bytes.toString('utf8')); }
        catch { require(false); }
    }
    function playing() { return phase === 'playing' || phase === 'resumed'; }
    function observe(entry, value) {
        require(entry.complete && entry.contextBound && entry.status === 200 && value?.protocol === protocol &&
            value.request_id === start && value.status_url === viewer() && typeof value.observed_at === 'string');
        const observed = Date.parse(value.observed_at);
        require(Number.isFinite(observed));
        return observed;
    }
    return {
        get armed() { return phase !== 'idle' && phase !== 'done'; },
        arm() {
            require(phase === 'idle');
            phase = 'opening';
        },
        route(method, path) {
            if (this.armed && method === 'POST' && path === ambientRenewalWitnessPath) return { ambientWitness: 'renewal' };
        },
        admit(entry) {
            if (!this.armed) return;
            const { method, path } = entry;
            if (method === 'POST' && path === ambientRenewalWitnessPath) return;
            if (method === 'GET' && path === context) return;
            if (phase === 'opening') {
                require(method === 'POST' && [`/api/v1/ambient-channels/${channel}/next`, '/api/v1/playback/prepare', root].includes(path));
                if (path === root) phase = 'starting';
                return;
            }
            if (method === 'GET' && path === viewer()) {
                require(['preparing', 'checking', 'retrying', 'play', 'expired'].includes(phase));
            } else if (path === `${viewer()}/withdraw`) {
                require(phase === 'stop' && method === 'POST');
                phase = 'withdrawing';
            } else if (path === `${viewer()}/settlement`) {
                require(phase === 'withdrawn' && method === 'GET');
            } else {
                const renewing = phase === 'renewing' || phase === 'renewing-again';
                const currentMedia = method === 'GET' && path.startsWith(media());
                const command = method === 'POST' && [`${viewer()}/renew`, `${viewer()}/checkpoint`].includes(path);
                require(entry.contextBound && ((playing() || renewing) && currentMedia || playing() && command));
                if (path.endsWith('/renew')) {
                    require(now() - since >= 14000 && trace.slice(mediaFrom).some((e) => e.path.startsWith(media()) &&
                        e.path.endsWith('.m4s') && e.complete && [200, 206].includes(e.status)));
                    phase = phase === 'playing' ? 'renewing' : 'renewing-again';
                }
            }
        },
        inspect(entry, request, response, headers) {
            if (!this.armed) return;
            const path = entry.path;
            if (path === root) {
                const body = decode(request), receipt = decode(response);
                start = body?.request_id;
                require(phase === 'starting' && typeof start === 'string' && uuid.test(start) &&
                    entry.contextBound && entry.status === 202 && entry.complete && headers.location === viewer() &&
                    body.protocol === protocol && body.selection?.playback_mode === 'ambient' &&
                    body.selection.ambient_channel_id === channel && receipt?.protocol === protocol &&
                    receipt.request_id === start && receipt.status_url === viewer());
                const observed = Date.parse(receipt.observed_at);
                deadline = Date.parse(receipt.lease_deadline);
                require(receipt.status === 'preparing' && deadline > observed && deadline - observed <= 60000);
                phase = 'preparing';
                since = now();
                return;
            }
            if (path === `${viewer()}/withdraw`) {
                const value = decode(response);
                require(phase === 'withdrawing' && entry.status === 202 && entry.complete &&
                    value?.request_id === start && value.protocol === protocol && value.admission_fenced === true &&
                    headers.location === `${viewer()}/settlement` && value.status_url === headers.location);
                phase = 'withdrawn';
                return;
            }
            if (path !== viewer() && path !== `${viewer()}/renew`) return;
            const value = decode(response), observed = observe(entry, value);
            if (entry.method === 'POST') {
                const body = decode(request);
                const next = Date.parse(value.lease_deadline);
                require(['renewing', 'renewing-again'].includes(phase) && value.status === 'renewed' &&
                    body && !Array.isArray(body) && typeof body === 'object' && !Object.keys(body).length &&
                    next > deadline && next > observed && next - observed <= 60000);
                deadline = next;
                phase = phase === 'renewing' ? 'lost' : 'lost-again';
                lastDrop = entry;
                return 'drop';
            }
            if (phase === 'expired') {
                require(observed >= deadline && ['stopping', 'released', 'failed'].includes(value.status) &&
                    value.ready == null && value.stream_url == null);
                phase = 'retired';
                return;
            }
            if (phase === 'preparing' && value.status === 'preparing') return;
            const revision = value.ready?.output_revision;
            require(value.status === 'ready' && typeof revision === 'string' && uuid.test(revision));
            if (phase === 'preparing') {
                output = revision;
                phase = 'playing';
                mediaFrom = trace.length;
            }
            require(revision === output && Date.parse(value.lease_deadline) === deadline && deadline > observed &&
                value.stream_url === `${media()}manifest.m3u8`);
            if (phase === 'checking') {
                refused = entry;
                phase = 'refused';
                return 'unavailable';
            }
            if (phase === 'retrying') {
                phase = 'checked';
                since = now();
            } else if (phase === 'play') {
                phase = 'resumed';
                mediaFrom = trace.length;
                since = now();
            }
        },
        witness(bytes) {
            const claim = decode(bytes);
            require(lastDrop?.dropped && claim && Object.keys(claim).length === 1);
            if (phase === 'lost' && claim.phase === 'check') phase = 'checking';
            else if (phase === 'refused' && refused.clientStatus === 503 && claim.phase === 'retry') phase = 'retrying';
            else if (phase === 'checked' && now() - since >= 15000 && claim.phase === 'play') phase = 'play';
            else if (phase === 'lost-again' && claim.phase === 'expired') phase = 'expired';
            else if (phase === 'retired' && claim.phase === 'stop') phase = 'stop';
            else require(false);
        },
        verify(result, observer) {
            require(phase === 'withdrawn' && result?.start === start && result.output === output &&
                observer.every((e) => e.method === 'GET' && [context, `${viewer()}/settlement`].includes(e.path)) &&
                observer.some((e) => e.path === `${viewer()}/settlement` && e.status === 200 && e.complete));
            phase = 'done';
            return { start, output };
        },
    };
}
