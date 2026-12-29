// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from './presets.mjs';
import { parseRecoveryInvocation } from './playback-recovery-inputs.mjs';
import { runGeoIpRuntime, verifyGeoIpRun } from '../qualification/geoip-runtime.mjs';

const image = `sha256:${'a'.repeat(64)}`;

test('GeoIP uses the guarded compiler and fixed library executable', () => {
    const mode = parseRecoveryInvocation(['--geoip', '--image', image]);
    assert.equal(mode.workload, 'geoip-linux');
    assert.equal(PRESETS[mode.workload].policy, 'build');
    assert.equal(mode.vodOutput, true);
    assert.equal(mode.geoip, true);
    assert.equal(mode.liveClients, false);
    assert.equal(parseRecoveryInvocation(['--vod-output', '--image', image]).geoip, false);
    assert.throws(() => parseRecoveryInvocation(['--geoip', '--image', image, '--ignored']));
});

test('a summary alone cannot qualify GeoIP', () => {
    const execution = { code: 0, stdout: 'test result: ok. 32 passed; 0 failed; 0 ignored;' };
    assert.throws(() => verifyGeoIpRun(execution, { exitCode: 0, oomKilled: false }), /incomplete/);
});

test('GeoIP test process is isolated and removed even on incomplete results', async () => {
    const operations = [];
    const ownership = {
        create: async (id, args, options) => {
            assert.equal(id, image);
            assert.deepEqual(args, ['geoip', '--test-threads=1']);
            assert.equal(options.network, 'none');
            assert.equal(options.readOnly, true);
            assert.equal(options.user, '65532:65532');
            assert.equal(options.noHealthcheck, true);
            assert.deepEqual(options.tmpfs, {
                '/tmp': 'rw,nosuid,nodev,noexec,size=33554432,uid=65532,gid=65532,mode=1770',
                '/data': 'rw,nosuid,nodev,noexec,size=16777216,uid=65532,gid=65532,mode=1770',
                '/cache': 'rw,nosuid,nodev,noexec,size=16777216,uid=65532,gid=65532,mode=1770',
            });
            assert.equal(options.environment, undefined);
            operations.push('create');
            return 'owned';
        },
        start: async () => ({ code: 1, stdout: '' }),
        inspect: async () => ({ state: { exitCode: 1, oomKilled: false } }),
        remove: async (id) => operations.push(`removed ${id}`),
    };
    await assert.rejects(runGeoIpRuntime({
        ownership, image, directory: '.', reserve: { admit: async () => operations.push('admitted') },
    }), /incomplete/);
    assert.deepEqual(operations, ['admitted', 'create', 'removed owned']);
});
