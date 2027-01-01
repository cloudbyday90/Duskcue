/*
 * Duskcue — Self-hosted media streaming server
 * Copyright (C) 2026-2026 Duskcue Contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import { boundedJson } from './json-body.js';
import { browserAccount } from '../household/browser-account.js';
import { retryAfterSeconds } from './retry-after.js';

const API_BASE = '/api/v1';

let bearerToken = null;
let serverOrigin = null;
let profileScopeController = new AbortController();
let profileScopeRevision = 0;

export function setBearerToken(token) {
    bearerToken = token;
}

export function clearBearerToken() {
    bearerToken = null;
}

export function setServerOrigin(origin) {
    serverOrigin = origin ? new URL(origin).origin : null;
}

export function clearServerOrigin() {
    serverOrigin = null;
}

export function getServerOrigin() {
    return serverOrigin;
}

export function requiresAuthenticatedMediaSource() {
    return Boolean(bearerToken);
}

export function streamRequestHeaders(url) {
    if (!bearerToken) return {};
    const origin = serverOrigin || globalThis.location?.origin;
    const request = new URL(url, origin);
    if (request.origin !== origin || !request.pathname.startsWith(`${API_BASE}/`)) {
        throw new Error('Media request is outside the selected server');
    }
    return { Authorization: `Bearer ${bearerToken}` };
}

export const mediaRequestHeaders = streamRequestHeaders;

export function invalidateProfileScopedRequests() {
    profileScopeController.abort();
    profileScopeController = new AbortController();
    profileScopeRevision += 1;
}

function buildUrl(base, path, params = {}) {
    const search = new URLSearchParams();
    appendParams(search, params);
    const query = search.toString();
    const prefix = serverOrigin ? `${serverOrigin}${base}` : base;
    return query ? `${prefix}${path}?${query}` : `${prefix}${path}`;
}

export function buildApiUrl(path, params = {}) {
    return buildUrl(API_BASE, path, params);
}

export function buildRootUrl(path, params = {}) {
    return buildUrl('', path, params);
}

export class ApiError extends Error {
    constructor(problem) {
        super(problem.detail || problem.title || `HTTP ${problem.status}`);
        this.name = 'ApiError';
        this.type = problem.type || '';
        this.title = problem.title || '';
        this.status = problem.status || 0;
        this.detail = problem.detail || '';
        this.traceId = problem.trace_id || '';
        this.instance = problem.instance || '';
        this.errors = problem.errors || null;
        this.retryAfter = null;
    }

    get isValidation() {
        return Array.isArray(this.errors);
    }

    get isRateLimited() {
        return this.status === 429;
    }

    get isUnauthorized() {
        return this.status === 401;
    }

    get isForbidden() {
        return this.status === 403;
    }

    get isNotFound() {
        return this.status === 404;
    }

    get isConflict() {
        return this.status === 409;
    }

    get isServerError() {
        return this.status >= 500;
    }

    fieldError(fieldName) {
        if (!this.errors) return undefined;
        return this.errors.find((e) => e.field === fieldName);
    }
}

function appendParams(search, params) {
    for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null) continue;
        if (Array.isArray(value)) {
            if (value.length === 0) continue;
            search.set(key, value.join(','));
        } else if (typeof value === 'boolean') {
            search.set(key, value ? 'true' : 'false');
        } else {
            search.set(key, String(value));
        }
    }
}

function buildHeaders(options) {
    const headers = {
        Accept: 'application/json',
    };
    if (bearerToken) {
        headers['Authorization'] = `Bearer ${bearerToken}`;
    }
    if (options.ifNoneMatch) {
        headers['If-None-Match'] = options.ifNoneMatch;
    }
    if (options.headers) {
        Object.assign(headers, options.headers);
    }
    return headers;
}

export async function request(method, path, options = {}) {
    if (options.resultMetadata && (!options.maxJsonBytes || options.returnResponse || options.responseType)) throw new Error('Invalid bounded response mode');
    const url = options.root ? buildRootUrl(path, options.params) : buildApiUrl(path, options.params);

    const headers = buildHeaders(options);
    const account = !bearerToken && !serverOrigin && !options.root && !options.sessionIndependent ? browserAccount.capture() : null;
    if (account) headers['X-Duskcue-Session'] = account.id;

    const hasBody = options.body !== undefined && options.body !== null;
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
    if (hasBody && !isFormData) {
        headers['Content-Type'] = 'application/json';
    }

    const profileScoped = options.profileScoped !== false;
    const requestScope = createRequestScope(options.signal, profileScoped);
    const requestRevision = profileScopeRevision;
    const fetchOptions = {
        method,
        headers,
        credentials: 'same-origin',
        signal: account ? AbortSignal.any([account.signal, requestScope.signal].filter(Boolean)) : requestScope.signal,
    };
    if (options.cache) fetchOptions['cache'] = options.cache;
    if (account) fetchOptions['redirect'] = 'error';
    else if (options.redirect) fetchOptions['redirect'] = options.redirect;
    if (hasBody) {
        fetchOptions.body = isFormData ? options.body : JSON.stringify(options.body);
    }

    try {
        let response;
        try {
            response = await fetch(url, /** @type {RequestInit} */ (fetchOptions));
        } catch (err) {
            if (err.name === 'AbortError') throw err;
            throw new ApiError({
                type: '/errors/network',
                title: 'NETWORK_ERROR',
                status: 0,
                detail: err.message || 'Network request failed',
            });
        }

        account?.ensure();
        ensureProfileScopeCurrent(profileScoped, requestRevision);

        if (options.returnResponse) {
            return response;
        }

        if (response.status === 204 || response.status === 304) {
            return options.resultMetadata ? responseMetadata(response, null) : null;
        }

        if (!response.ok) {
            let problem;
            try {
                problem = options.maxJsonBytes
                    ? await boundedJson(response, options.maxJsonBytes, requestScope.signal)
                    : await response.json();
            } catch {
                problem = {
                    type: `/errors/http_${response.status}`,
                    title: `HTTP_${response.status}`,
                    status: response.status,
                    detail: response.statusText || 'Unknown error',
                };
            }
            account?.ensure();
            ensureProfileScopeCurrent(profileScoped, requestRevision);
            const sessionExpired = response.status === 401 && problem?.title === 'AUTH_005';
            if (options.maxJsonBytes) {
                requestScope.signal?.throwIfAborted();
                const title = typeof problem?.title === 'string' && options.problemTitles?.includes(problem.title)
                    ? problem.title : `HTTP_${response.status}`;
                problem = { status: response.status, title };
            }
            if (sessionExpired && !options.signingOut) account?.expired();
            const error = new ApiError(problem);
            const retryAfter = response.headers.get('Retry-After');
            if (retryAfter) {
                error.retryAfter = options.maxJsonBytes ? retryAfterSeconds(retryAfter) : parseInt(retryAfter, 10);
            }
            throw error;
        }

        const contentType = response.headers.get('Content-Type') || '';
        if (options.resultMetadata && contentType.split(';')[0].trim().toLowerCase() !== 'application/json') {
            await response.body?.cancel().catch(() => {});
            throw new Error('Unexpected bounded response media type');
        }
        if (options.responseType === 'text') {
            const text = await response.text();
            account?.ensure();
            ensureProfileScopeCurrent(profileScoped, requestRevision);
            return text;
        }
        if (options.responseType === 'blob') {
            const blob = await response.blob();
            account?.ensure();
            ensureProfileScopeCurrent(profileScoped, requestRevision);
            return blob;
        }
        if (contentType.includes('application/json')) {
            const body = options.maxJsonBytes
                ? await boundedJson(response, options.maxJsonBytes, requestScope.signal, options.jsonReviver)
                : await response.json();
            account?.ensure();
            ensureProfileScopeCurrent(profileScoped, requestRevision);
            return options.resultMetadata ? responseMetadata(response, body) : body;
        }

        return null;
    } finally {
        requestScope.dispose();
    }
}

function responseMetadata(response, body) {
    const selected = {};
    for (const [key, limit] of [['ETag', 256], ['Location', 512], ['Retry-After', 128]]) {
        const value = response.headers.get(key);
        if (value !== null && value.length > limit) throw new Error('Response metadata exceeds its budget');
        selected[key] = value;
    }
    return { body, status: response.status, etag: selected.ETag, location: selected.Location, retryAfter: retryAfterSeconds(selected['Retry-After']) };
}

function createRequestScope(externalSignal, profileScoped) {
    if (!profileScoped) {
        return { signal: externalSignal, dispose() {} };
    }
    if (!externalSignal) {
        return { signal: profileScopeController.signal, dispose() {} };
    }

    const controller = new AbortController();
    const scopeSignal = profileScopeController.signal;
    const abort = () => controller.abort();
    externalSignal.addEventListener('abort', abort, { once: true });
    scopeSignal.addEventListener('abort', abort, { once: true });
    if (externalSignal.aborted || scopeSignal.aborted) {
        controller.abort();
    }
    return {
        signal: controller.signal,
        dispose() {
            externalSignal.removeEventListener('abort', abort);
            scopeSignal.removeEventListener('abort', abort);
        },
    };
}

function ensureProfileScopeCurrent(profileScoped, requestRevision) {
    if (profileScoped && requestRevision !== profileScopeRevision) {
        throw new DOMException('Profile scope changed', 'AbortError');
    }
}

export function get(path, params = {}, options = {}) {
    return request('GET', path, { ...options, params });
}

export function rootGet(path, params = {}, options = {}) {
    return request('GET', path, { ...options, params, root: true });
}

export function post(path, body = undefined, options = {}) {
    return request('POST', path, { ...options, body });
}

export function patch(path, body = undefined, options = {}) {
    return request('PATCH', path, { ...options, body });
}

export function put(path, body = undefined, options = {}) {
    return request('PUT', path, { ...options, body });
}

export function del(path, options = {}) {
    return request('DELETE', path, options);
}
