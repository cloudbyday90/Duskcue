// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

export const ambientStartLossStage = 'ambient-start-loss';
export const ambientStartWitnessPath = '/qualification/ambient-start-loss';
const root = '/api/v1/playback-commands';
const legacyStart = '/api/v1/playback/start';
const protocol = 'duskcue-vod-command/2';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function createAmbientStartLoss(trace, channels) {
    let offset, start, failure = false, phase = 0, finished = false;
    const entries = () => trace.slice(offset);
    const starts = () => entries().filter((entry) => entry.method === 'POST' && entry.path === root);
    const status = () => entries().filter((entry) => entry.method === 'GET' && entry.path === `${root}/${start}`);
    const commandReads = () => entries().some((entry) => entry.method === 'GET' && entry.path.startsWith(`${root}/`));
    const media = () => entries().filter((entry) => entry.path.startsWith(`${root}/`) && entry.path.includes('/outputs/'));
    const legacy = () => entries().some((entry) => entry.method === 'POST' && entry.path === legacyStart);
    function require(condition) {
        if (condition && !failure) return;
        failure = true;
        throw new Error('Ambient Start loss evidence differs.');
    }
    return {
        get armed() { return offset !== undefined && !finished; },
        arm() {
            require(offset === undefined);
            offset = trace.length;
        },
        route(method, path) {
            if (method !== 'POST') return undefined;
            if (this.armed && path === ambientStartWitnessPath) return { ambientWitness: 'start' };
            if (path === legacyStart) return { refuseLegacy: true };
        },
        admit(entry) {
            if (this.armed && entry.method === 'POST' && entry.path === root) require(starts().length === 1);
        },
        drop(entry, requestBytes, receiptBytes, location) {
            if (!this.armed || entry.method !== 'POST' || entry.path !== root || entry.status !== 202) return false;
            const request = JSON.parse(requestBytes.toString('utf8'));
            const receipt = JSON.parse(receiptBytes.toString('utf8'));
            const id = request?.request_id;
            const statusPath = `${root}/${id}`;
            require(start === undefined && typeof id === 'string' && uuid.test(id) &&
                request.protocol === protocol && request.selection?.playback_mode === 'ambient' &&
                channels.includes(request.selection?.ambient_channel_id) && entry.contextBound &&
                receipt?.protocol === protocol && receipt.request_id === id &&
                receipt.status_url === statusPath && location === statusPath);
            start = id;
            return true;
        },
        witness(body) {
            const claim = JSON.parse(body.toString('utf8'));
            require(claim && Object.keys(claim).length === 1 && starts().length === 1 &&
                starts()[0].dropped && starts()[0].complete && !legacy() && media().length === 0);
            if (phase === 0) require(claim.phase === 'check' && !commandReads());
            else require(phase === 1 && claim.phase === 'play' && status().some((entry) =>
                entry.contextBound && entry.complete && entry.status === 200));
            phase++;
        },
        verify(result, otherTrace) {
            const output = result?.output;
            const settlement = `${root}/${start}/settlement`;
            const observerPaths = ['/api/v1/auth/session-context', settlement];
            require(phase === 2 && result?.start === start && typeof output === 'string' && uuid.test(output) &&
                starts().length === 1 && !legacy() &&
                otherTrace.every((entry) => entry.method === 'GET' && observerPaths.includes(entry.path)) &&
                otherTrace.some((entry) => entry.path === settlement && entry.complete && entry.status === 200));
            const outputPath = `${root}/${start}/outputs/${output}/hls/`;
            const delivered = media();
            require(delivered.length > 0 && delivered.every((entry) => entry.path.startsWith(outputPath)) &&
                delivered.some((entry) => entry.contextBound && entry.complete && entry.path.endsWith('.m4s') &&
                    [200, 206].includes(entry.status)));
            finished = true;
            return start;
        },
    };
}
