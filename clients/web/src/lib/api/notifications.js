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
 * but WITHOUT ANY WARRANTY; without even the implied
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import { get, post, put, del } from './core.js';

function scoped(signal) {
    return { signal, cache: 'no-store', redirect: 'error' };
}

export async function listNotifications(params = {}, signal = null) {
    return get('/notifications', params, scoped(signal));
}

export async function getUnreadCount(signal = null) {
    return get('/notifications/unread-count', {}, scoped(signal));
}

export async function markNotificationRead(notificationId, signal = null) {
    return post(`/notifications/${notificationId}/read`, undefined, scoped(signal));
}

export async function markAllRead(signal = null) {
    return post('/notifications/read-all', undefined, scoped(signal));
}

export async function deleteNotification(notificationId, signal = null) {
    return del(`/notifications/${notificationId}`, scoped(signal));
}

export async function deleteReadNotifications(signal = null) {
    return del('/notifications/read', scoped(signal));
}

export async function listNotificationTypes() {
    return get('/notification-types');
}

export async function listNotificationPreferences(signal = null) {
    return get('/user/notification-preferences', {}, scoped(signal));
}

export async function updateNotificationPreference(typeId, data, signal = null) {
    return put(`/user/notification-preferences/${typeId}`, data, scoped(signal));
}

export async function sendTestNotification(data = {}) {
    return post('/notifications/test', data);
}

export async function listPushDevices(signal = null) {
    return get('/user/push-devices', {}, scoped(signal));
}

export async function registerPushDevice(data) {
    return post('/user/push-devices', data);
}

export async function updatePushDevice(deviceId, data) {
    return put(`/user/push-devices/${deviceId}`, data);
}

export async function deletePushDevice(deviceId, signal = null) {
    return del(`/user/push-devices/${deviceId}`, scoped(signal));
}
