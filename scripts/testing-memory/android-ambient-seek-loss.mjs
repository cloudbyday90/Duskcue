// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

export const ambientSeekLossStage = 'ambient-seek-loss';
export const ambientSeekWitnessPath = '/qualification/ambient-seek-loss';
const root = '/api/v1/playback-commands';
const protocol = 'duskcue-vod-command/2';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const configuration = new RegExp(`^${root}/([^/]+)/configuration$`);

const decode = (bytes) => JSON.parse(bytes.toString('utf8'));
const isId = (value) => typeof value === 'string' && uuid.test(value);

export function createAmbientSeekLoss(trace) {
    let offset, change, config, seek, candidate, replacement, refused, recovered = false;
    let failure = false, phase = 0, finished = false;
    const entries = () => trace.slice(offset);
    const afterChange = () => trace.slice(change + 1);
    const operationPath = () => `${root}/${seek.start}/operations/${seek.operation}`;
    const viewerPath = () => `${root}/${seek.start}`;
    const media = (list) => list.filter((entry) => entry.path.includes('/outputs/'));
    function require(condition) {
        if (condition && !failure) return;
        failure = true;
        throw new Error('Ambient seek loss evidence differs.');
    }
    return {
        get armed() { return offset !== undefined && !finished; },
        arm() {
            require(offset === undefined);
            offset = trace.length;
        },
        route(method, path) {
            if (this.armed && method === 'POST' && path === ambientSeekWitnessPath) return { ambientWitness: 'seek' };
        },
        admit(entry) {
            if (!this.armed || entry.method !== 'POST' || !configuration.test(entry.path)) return;
            require(change === undefined);
            change = trace.length - 1;
        },
        inspect(entry, requestBody, responseBody, headers, ifMatch) {
            if (!this.armed) return;
            const match = configuration.exec(entry.path);
            if (match && entry.method === 'GET' && entry.status === 200) {
                const value = decode(responseBody);
                require(change === undefined && entry.contextBound && isId(match[1]) && value?.protocol === protocol &&
                    value.request_id === match[1] && isId(value.output_revision) && value.pending_operation === null &&
                    typeof headers.etag === 'string' && /^"vod-config-[a-f0-9]{64}"$/.test(headers.etag));
                config = { start: match[1], expected: value.output_revision, etag: headers.etag };
            } else if (match && entry.method === 'POST' && entry.status === 202) {
                const body = decode(requestBody), receipt = decode(responseBody);
                require(!seek && config && entry.contextBound && config.start === match[1] && ifMatch === config.etag &&
                    body?.protocol === protocol && body.expected_output === config.expected && isId(body.operation_id) &&
                    body.action?.kind === 'seek' && body.action.position_ms === 5000);
                seek = { start: config.start, operation: body.operation_id, previous: config.expected };
                require(receipt?.protocol === protocol && receipt.request_id === seek.start &&
                    receipt.operation_id === seek.operation && receipt.status_url === operationPath() &&
                    headers.location === operationPath() && isId(receipt.output_revision) &&
                    receipt.output_revision !== seek.previous);
                candidate = receipt.output_revision;
                return 'drop';
            } else if (seek && entry.method === 'GET' && entry.path === operationPath() && entry.status === 200) {
                const receipt = decode(responseBody);
                require(phase >= 1 && entry.contextBound && receipt?.protocol === protocol &&
                    receipt.request_id === seek.start && receipt.operation_id === seek.operation &&
                    receipt.status_url === operationPath());
                if (receipt.status === 'completed') {
                    require(receipt.output_revision === candidate);
                    replacement = receipt.output_revision;
                }
            } else if (seek && entry.method === 'GET' && entry.path === viewerPath() && entry.status === 200 && phase < 3) {
                const receipt = decode(responseBody);
                require(replacement && entry.contextBound && receipt?.request_id === seek.start &&
                    receipt.status === 'ready' && receipt.ready?.output_revision === replacement);
                if (phase === 1) {
                    require(!refused);
                    refused = entry;
                    return 'unavailable';
                }
                require(phase === 2 && afterChange().slice(afterChange().indexOf(refused) + 1)
                    .some((sample) => sample.path === operationPath() && sample.complete && sample.status === 200));
                recovered = true;
            }
        },
        witness(body) {
            const value = decode(body);
            require(value && Object.keys(value).length === 1 && seek && trace[change]?.complete &&
                trace[change].dropped && media(afterChange()).length === 0);
            if (phase === 0) require(value.phase === 'check' && !afterChange().some((entry) =>
                entry.path === operationPath() || entry.path === viewerPath()));
            else if (phase === 1) require(value.phase === 'check-again' && refused?.clientStatus === 503);
            else require(phase === 2 && value.phase === 'play' && recovered);
            phase++;
        },
        verify(result, otherTrace) {
            require(phase === 3 && result?.start === seek?.start && result.operation === seek.operation &&
                result.previous === seek.previous && result.output === replacement);
            const settlement = `${viewerPath()}/settlement`;
            const delivered = media(afterChange());
            const prefix = `${viewerPath()}/outputs/${replacement}/hls/`;
            require(entries().filter((entry) => entry.method === 'POST' && entry.path === root).length === 1 &&
                !entries().some((entry) => entry.path === '/api/v1/playback/start') &&
                otherTrace.every((entry) => entry.method === 'GET' &&
                    ['/api/v1/auth/session-context', settlement].includes(entry.path)) &&
                otherTrace.some((entry) => entry.path === settlement && entry.complete && entry.status === 200) &&
                delivered.every((entry) => entry.path.startsWith(prefix)) &&
                delivered.some((entry) => entry.contextBound && entry.complete && entry.path.endsWith('.m4s') &&
                    [200, 206].includes(entry.status)));
            finished = true;
            return { ...seek, output: replacement };
        },
    };
}
