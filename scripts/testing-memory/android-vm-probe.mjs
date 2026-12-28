// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { request } from 'node:http';
import { observationFailure } from './android-observation.mjs';
import { androidVmUri } from './android-vm-identity.mjs';

export async function androidVmRead(uri, method, parameters, budget) {
    const port = Number(new URL(uri).port);
    if (androidVmUri(`The Dart VM service is listening on ${uri}`, port) !== uri
        || !['getVM', 'getIsolate'].includes(method)) throw new Error('Unapproved Android VM readiness request.');
    const url = new URL(`${uri}${method}`);
    if (method === 'getVM' && Object.keys(parameters).length || method === 'getIsolate' && (Object.keys(parameters).join() !== 'isolateId'
        || !/^isolates\/[0-9]+$/.test(parameters.isolateId))) throw new Error('Unapproved Android VM readiness parameters.');
    url.search = new URLSearchParams(parameters).toString();
    let size = 0, failure, response;
    const chunks = [];
    const timeoutMs = Math.min(5000, budget.remaining(true));
    const req = request(url, { method: 'GET', agent: false, headers: { 'Accept-Encoding': 'identity', Accept: 'application/json' } });
    const cancel = () => req.destroy(observationFailure('cancelled'));
    const timer = setTimeout(() => req.destroy(observationFailure('timeout')), timeoutMs);
    budget.signal.addEventListener('abort', cancel, { once: true });
    if (budget.signal.aborted) cancel();
    try {
        await new Promise((resolve) => {
            req.on('error', (error) => { failure ||= error; });
            req.once('close', resolve);
            req.once('response', (value) => {
                response = value;
                if (value.statusCode !== 200 || value.headers['content-encoding'] && value.headers['content-encoding'] !== 'identity'
                    || !/^application\/json(?:;\s*charset=utf-8)?$/i.test(value.headers['content-type'] || '')) {
                    failure ||= observationFailure('response');
                    req.destroy(failure);
                    return;
                }
                value.on('error', (error) => { failure ||= error; });
                value.on('data', (chunk) => {
                    try {
                        budget.consume(chunk.length); size += chunk.length;
                        if (size > 1048576) throw observationFailure('output');
                        chunks.push(chunk);
                    } catch (error) { failure ||= error; req.destroy(error); }
                });
            });
            req.end();
        });
        if (response && !response.closed) await new Promise((resolve) => response.once('close', resolve));
        if (failure) {
            if (failure.code === 'ECONNRESET') throw observationFailure('reset');
            if (failure.code === 'ECONNREFUSED') throw observationFailure('connect');
            if (failure.code === 'ETIMEDOUT') throw observationFailure('timeout');
            throw observationFailure(budget.reason ?? failure.commandKind ?? 'io');
        }
        if (!response?.complete) throw observationFailure('truncated');
        let data;
        try { data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))); }
        catch { throw observationFailure('invalid'); }
        if (!data || data.error || !data.result || data.jsonrpc !== '2.0') throw observationFailure('invalid');
        return data.result;
    } finally {
        clearTimeout(timer);
        budget.signal.removeEventListener('abort', cancel);
        req.destroy();
    }
}
