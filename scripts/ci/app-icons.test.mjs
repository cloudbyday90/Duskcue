// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const catalog = new URL('../../clients/mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Contents.json', import.meta.url);
const required = ['iphone/20x20/2x', 'iphone/20x20/3x', 'ios-marketing/1024x1024/1x'];

function validate(source) {
    const { info, images } = JSON.parse(source);
    assert.equal(info.version, 1);
    assert.equal(info.author, 'xcode');
    assert.ok(Array.isArray(images));
    const slots = new Set();
    for (const { idiom, size, scale } of images) {
        assert.match(idiom, /^[a-z][a-z-]*$/);
        assert.match(size, /^([1-9][0-9]*(?:\.[0-9]+)?)x\1$/);
        assert.match(scale, /^[123]x$/);
        const key = [idiom, size, scale].join('/');
        assert.ok(!slots.has(key), `Duplicate app icon slot ${key}`);
        slots.add(key);
    }
    for (const key of required) assert.ok(slots.has(key), `Missing app icon slot ${key}`);
}

test('the iOS scaffold declares both phone scales and the marketing icon', async () => {
    validate(await readFile(catalog, 'utf8'));
});

test('icon validation rejects malformed JSON, wrong versions, missing and duplicate slots', async () => {
    const current = JSON.parse(await readFile(catalog, 'utf8'));
    const { images } = current;
    assert.throws(() => validate('{'), SyntaxError);
    assert.throws(() => validate(JSON.stringify({ ...current, info: { author: 'xcode', version: 2 } })));
    assert.throws(() => validate(JSON.stringify({ ...current, images: [] })), /Missing/);
    assert.throws(() => validate(JSON.stringify({ ...current, images: [...images, images[0]] })), /Duplicate/);
});
