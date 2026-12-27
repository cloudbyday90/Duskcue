// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

export const ambientStopLossStage = 'ambient-stop-loss';
export const ambientStopWitnessPath = '/qualification/ambient-stop-loss';
const root = '/api/v1/playback-commands';
const context = '/api/v1/auth/session-context';
const protocol = 'duskcue-vod-command/2';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function createAmbientStopLoss(trace, channel) {
    let offset, start, withdrawal, failedRead, settled;
    let phase = 'opening';
    let invalid = false;
    const settlement = () => `${root}/${start}/settlement`;
    function require(condition) {
        if (condition && !invalid) return;
        invalid = true;
        throw new Error('Ambient withdrawal evidence differs.');
    }
    function decode(bytes) {
        try { return JSON.parse(bytes.toString('utf8')); }
        catch { require(false); }
    }
    return {
        get armed() { return offset !== undefined && phase !== 'done'; },
        arm() {
            require(offset === undefined);
            offset = trace.length;
        },
        route(method, path) {
            if (this.armed && method === 'POST' && path === ambientStopWitnessPath) return { ambientWitness: 'stop' };
        },
        admit(entry) {
            if (!this.armed) return;
            const { method, path } = entry;
            if (method === 'POST' && path === ambientStopWitnessPath) return;
            if (withdrawal) {
                require(method === 'GET' && (path === context || path === settlement()) &&
                    ['checking', 'rechecking'].includes(phase) && !settled);
                return;
            }
            require(path !== '/api/v1/playback/start' && !path.endsWith('/settlement'));
            if (method === 'POST' && path === root) {
                require(phase === 'opening');
                phase = 'starting';
            }
            if (path.endsWith('/withdraw')) {
                require(phase === 'playing' && method === 'POST' && path === `${root}/${start}/withdraw`);
                withdrawal = entry;
            }
        },
        inspect(entry, request, response, headers) {
            if (!this.armed) return;
            if (entry.path === root && entry.method === 'POST') {
                const body = decode(request), receipt = decode(response);
                start = body?.request_id;
                require(typeof start === 'string' && uuid.test(start) && entry.contextBound && entry.status === 202 &&
                    body.protocol === protocol && body.selection?.playback_mode === 'ambient' &&
                    body.selection.ambient_channel_id === channel && receipt?.request_id === start &&
                    receipt.protocol === protocol && receipt.status_url === `${root}/${start}` && headers.location === receipt.status_url);
                phase = 'playing';
                return;
            }
            if (entry !== withdrawal && entry.path !== settlement()) return;
            const receipt = decode(response);
            require(receipt?.request_id === start && receipt.protocol === protocol && receipt.status_url === settlement() &&
                receipt.admission_fenced === true && receipt.preparation_complete === true &&
                typeof receipt.parent_released === 'boolean' && ['pending', 'settled'].includes(receipt.status) &&
                (receipt.status !== 'settled' || receipt.parent_released));
            if (entry === withdrawal) {
                const body = decode(request);
                require(entry.status === 202 && headers.location === settlement() &&
                    body?.protocol === protocol && Object.keys(body).length === 1);
                phase = 'lost';
                return 'drop';
            }
            require(entry.status === 200);
            if (phase === 'checking') {
                failedRead = entry;
                phase = 'refused';
                return 'unavailable';
            }
            require(phase === 'rechecking' && !settled);
            if (receipt.status === 'settled') settled = entry;
        },
        witness(bytes) {
            const claim = decode(bytes);
            require(withdrawal?.complete && withdrawal.dropped && claim && Object.keys(claim).length === 1);
            if (phase === 'lost') {
                require(claim.phase === 'check');
                phase = 'checking';
            } else {
                require(phase === 'refused' && failedRead.clientStatus === 503 && claim.phase === 'check-again');
                phase = 'rechecking';
            }
        },
        verify(result, observer) {
            require(phase === 'rechecking' && settled?.complete && result?.start === start &&
                typeof result.output === 'string' && uuid.test(result.output));
            const prefix = `${root}/${start}/outputs/${result.output}/hls/`;
            const media = trace.slice(offset, trace.indexOf(withdrawal)).filter((entry) => entry.path.includes('/outputs/'));
            require(media.every((entry) => entry.path.startsWith(prefix)) &&
                media.some((entry) => entry.contextBound && entry.complete && entry.path.endsWith('.m4s') &&
                    [200, 206].includes(entry.status)));
            require(observer.every((entry) => entry.method === 'GET' && [context, settlement()].includes(entry.path)) &&
                observer.some((entry) => entry.path === settlement() && entry.status === 200 && entry.complete));
            phase = 'done';
            return { start, output: result.output };
        },
    };
}
