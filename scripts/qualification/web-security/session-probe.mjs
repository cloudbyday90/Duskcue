// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import assert from 'node:assert/strict';

function cookies(nonce) {
    return [
        `security_probe=${nonce}; HttpOnly; SameSite=Strict; Path=/`,
        'previous_probe=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Strict; Path=/',
    ];
}

export function answerSessionProbe(request, response, nonce) {
    const expected = JSON.stringify({ nonce });
    let body = '';
    request.setEncoding('utf8');
    request.on('error', () => response.destroy());
    request.on('data', (chunk) => {
        if (body.length + chunk.length > expected.length) request.destroy();
        else body += chunk;
    });
    request.once('end', () => {
        if (body !== expected || request.method !== 'POST' || request.headers['content-type'] !== 'application/json'
            || request.headers.cookie !== `security_probe=${nonce}`) {
            response.writeHead(400).end();
            return;
        }
        response.writeHead(200, { 'content-type': 'application/json', 'set-cookie': cookies(nonce), 'cache-control': 'no-store' });
        response.end(JSON.stringify({
            origin: request.headers.origin, host: request.headers['x-forwarded-host'],
            protocol: request.headers['x-forwarded-proto'], address: request.headers['x-forwarded-for'],
        }));
    });
}

export async function verifySessionProbe(requests, listener, publicOrigin, nonce, signal) {
    const result = await requests.postSessionProbe(listener, nonce, signal, publicOrigin);
    assert.equal(result.status, 200);
    assert.deepEqual(result.headers['set-cookie'], cookies(nonce));
    assert.equal(result.headers['cache-control'], 'no-store');
    const url = new URL(publicOrigin);
    assert.deepEqual(JSON.parse(result.body), {
        origin: publicOrigin, host: url.host, protocol: url.protocol.slice(0, -1), address: '127.0.0.1',
    });
}
