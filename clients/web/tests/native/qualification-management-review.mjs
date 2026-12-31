// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { expect } from '@playwright/test';
import { managementIds } from '../fixtures/live-tv-management.js';
import { draftMarkers } from './qualification-management-audit.mjs';
import { keyboardReach } from './qualification-focus.mjs';

const picker = (page) => page.getByLabel('Choose a household', { exact: true });
const review = (page) => page.getByRole('dialog', { name: 'Review action', exact: true });
const keep = (page) => review(page).getByRole('button', { name: 'Keep editing', exact: true });
const discard = (page) => review(page).getByRole('button', { name: 'Discard changes', exact: true });

function draftFields(label) {
    const origin = `https://review-${label}.invalid`;
    const marker = `REVIEW_${label.toUpperCase()}`;
    return [
        ['Dispatcharr M3U URL', `${origin}/playlist?key=${marker}`],
        ['Dispatcharr XMLTV URL', `${origin}/guide?key=${marker}`],
        ['Expected feed origin', origin],
        ['Approved IP addresses, one per line in connection order', label === 'primary' ? '192.0.2.101' : '192.0.2.102'],
        ['Administrator Live TV ceiling', '3'],
    ];
}

export async function assertPrivateState(page, clean = false) {
    const safe = await page.evaluate(({ markers, clean }) => {
        const saved = JSON.stringify([location.href, history.state, localStorage, sessionStorage, document.cookie]);
        const rendered = [document.body.innerText, ...Array.from(document.querySelectorAll('input,textarea'), (field) => field.value)];
        return !markers.some((key) => saved.includes(key) || (clean && rendered.some((value) => value.includes(key))));
    }, { markers: [...draftMarkers, 'tonight-fixture-'], clean });
    expect(safe, 'Draft and bearer isolation').toBe(true);
}

async function checkFields(page, label, clean) {
    for (const [name, value] of draftFields(label)) {
        const field = page.getByLabel(name, { exact: true });
        await expect(field).toBeVisible();
        expect(await field.inputValue() === (clean ? '' : value), `Unexpected ${name} draft state`).toBe(true);
    }
    await assertPrivateState(page, clean);
}

async function editWithStatusPending(page, label, gate) {
    await picker(page).selectOption(managementIds.target);
    await expect.poll(() => gate.received).toBe(true);
    await checkFields(page, label, true);
    for (const [name, value] of draftFields(label)) {
        const field = page.getByLabel(name, { exact: true });
        await expect(field).toBeEditable();
        await field.fill(value);
    }
    await checkFields(page, label, false);
}

async function confirmDiscard(page) {
    await expect(keep(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(discard(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(review(page)).toHaveCount(0);
}

async function withStatusGate(api, work) {
    const audit = api.managementAudit;
    const before = audit.reads;
    const beforeWrites = api.scenario.management.writes.length;
    const gate = audit.holdStatus();
    try {
        await work(gate);
        audit.check();
        expect(audit.reads).toBeGreaterThan(before);
        const writes = api.scenario.management.writes.length - beforeWrites;
        expect(writes).toBe(0);
        return { reads: audit.reads - before, writes, statusCancelled: gate.cancelled };
    } catch (error) {
        audit.privateFailure = true;
        const summary = error.name === 'TimeoutError' ? 'deadline exceeded' : 'assertion failed';
        const site = error.stack?.match(/qualification-management-review\.mjs:\d+:\d+/)?.[0];
        throw new Error(`Management review failed at ${site || 'fixture'}: ${summary}`);
    } finally {
        gate.release();
    }
}

export async function exerciseHouseholdReview(page, api, label, evidence) {
    await page.goto(new URL('/settings/live-tv', page.url()).href);
    return withStatusGate(api, async (gate) => {
        await editWithStatusPending(page, label, gate);
        await keyboardReach(page, picker(page), `management-${label}-household`, evidence);
        await page.keyboard.press('ArrowUp');
        await expect(keep(page)).toBeFocused();
        await expect(picker(page)).toHaveValue(managementIds.target);
        const status = page.getByRole('status', { includeHidden: true }).filter({ hasText: 'Latest refresh succeeded' });
        await expect(status).toHaveCount(0);
        gate.release();
        await expect(status).toBeVisible();
        expect(gate.cancelled).toBe(false);
        await checkFields(page, label, false);
        await page.keyboard.press('Tab');
        await expect(discard(page)).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(keep(page)).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(review(page)).toHaveCount(0);
        await expect(picker(page)).toBeFocused();
        await expect(picker(page)).toHaveValue(managementIds.target);
        await checkFields(page, label, false);
        await page.keyboard.press('ArrowUp');
        await confirmDiscard(page);
        await expect(picker(page)).toHaveValue(api.scenario.user.id);
        await checkFields(page, label, true);
        await picker(page).selectOption(managementIds.target);
        await expect(picker(page)).toHaveValue(managementIds.target);
        await expect(status).toBeVisible();
        await checkFields(page, label, true);
    });
}

export async function leavePrimaryManagement(page, api) {
    return withStatusGate(api, async (gate) => {
        await editWithStatusPending(page, 'primary', gate);
        await page.getByRole('button', { name: 'User menu', exact: true }).click();
        await page.locator('#profile-disclosure').getByRole('link', { name: 'Settings', exact: true }).click();
        expect(gate.cancelled).toBe(false);
        await confirmDiscard(page);
        await expect.poll(() => new URL(page.url()).pathname).toBe('/settings');
        await expect.poll(() => gate.cancelled).toBe(true);
        await expect(picker(page)).toHaveCount(0);
        await assertPrivateState(page, true);
    });
}
