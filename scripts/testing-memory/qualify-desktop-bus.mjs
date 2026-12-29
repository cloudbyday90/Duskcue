// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { appendFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runBounded } from '../qualification/commands.mjs';
import { ownedDocker } from '../qualification/owned.mjs';
import { desktopImage, desktopProof, desktopSources } from './desktop-bus.mjs';
import { runCompilerCommand } from './linux-compile-command.mjs';
import { createLinuxDockerProbe } from './linux-docker-probe.mjs';
import { evaluateLinuxHeadroom, readLinuxSample, readLocalEngine } from './linux-engine-headroom.mjs';
import { watchLinuxReserve } from './linux-reserve-watchdog.mjs';
import { copyRecoverySnapshot } from './playback-recovery-inputs.mjs';
import { ownedWorkflowEvidence } from './workflow-evidence.mjs';

const workspace = fileURLToPath(new URL('../../', import.meta.url));

async function compile(owner, engine, record, tag, source, snapshot) {
    const initial = await readLinuxSample(engine);
    const decision = evaluateLinuxHeadroom(initial, initial);
    if (!decision.allowed) throw new Error(decision.reason);
    await record(initial);
    const probe = await createLinuxDockerProbe(owner, engine, initial);
    try {
        const baseline = probe?.initial ?? initial;
        const admission = evaluateLinuxHeadroom(baseline, initial);
        if (!admission.allowed) throw new Error(admission.reason);
        const args = ['--context', engine.context, 'build', '--progress=plain', '--platform=linux/amd64',
            '-f', join(snapshot, 'docker/desktop-bus/Dockerfile'), '--build-arg', 'SOURCE_SHA256=' + source.sha256,
            '-t', tag, snapshot];
        return await runCompilerCommand(workspace, args, owner, engine, baseline, record, probe?.read);
    } finally {
        if (probe) await probe.cleanup();
    }
}

async function qualify(owner, engine, record, tag, result) {
    const reserve = await watchLinuxReserve(engine, record);
    let cleaning = false;
    const command = (args, extra) => runBounded('docker.exe', ['--context', engine.context, ...args],
        { cwd: workspace, timeoutMs: 30000, bytes: 1048576, ...extra, abortSignal: cleaning ? undefined : reserve.signal });
    const metadata = async (args) => {
        const execution = await command(args, { timeoutMs: 5000 });
        if (execution.code !== 0 || execution.signal) throw new Error('Docker metadata unavailable.');
        return JSON.parse(execution.stdout);
    };
    const ownership = ownedDocker(owner.directory, owner.resourceId, { command, metadata }, { marker: owner.marker, context: engine.context });
    try {
        await reserve.admit();
        result.image = desktopImage(await metadata(['image', 'inspect', tag, '--format', '{{json .}}']), result.source);
        const id = await ownership.create(result.image, [], {
            network: 'none', memory: 4294967296, pids: 256, user: '65532:65532', readOnly: true, noHealthcheck: true,
            tmpfs: { '/tmp': 'rw,nosuid,nodev,noexec,size=134217728,uid=65532,gid=65532,mode=1770' },
        });
        const execution = await ownership.start(id, { timeoutMs: 120000, log: join(owner.directory, 'runtime.log') });
        const { state, limits } = await ownership.inspect(id);
        result.limits = limits;
        result.phases = desktopProof(execution, state);
    } finally {
        cleaning = true;
        try { result.removed = await ownership.cleanup(); }
        finally { await reserve.finish(); }
    }
}

async function main() {
    if (process.platform !== 'win32' || process.argv.length !== 2) throw new Error('Use the desktop-bus-linux preset without arguments.');
    const owner = await ownedWorkflowEvidence(workspace, process.env, 'desktop-bus-linux');
    const engine = await readLocalEngine();
    if (!['x86_64', 'amd64'].includes(engine.architecture)) throw new Error('This desktop fixture requires native Linux amd64.');
    const snapshot = join(owner.directory, 'source');
    const tag = 'duskcue-desktop-bus:' + owner.resourceId;
    const record = (sample) => appendFile(join(owner.directory, 'linux-memory.jsonl'), JSON.stringify(sample) + '\n');
    const source = await desktopSources(workspace);
    const result = { status: 'failed', source: source.sha256, tag, startedAt: new Date().toISOString() };
    try {
        await writeFile(join(owner.directory, 'source-manifest.json'), JSON.stringify(source, null, 2));
        await copyRecoverySnapshot(workspace, snapshot, source, desktopSources);
        result.compiler = await compile(owner, engine, record, tag, source, snapshot);
        await qualify(owner, engine, record, tag, result);
        for (const root of [workspace, snapshot]) {
            if ((await desktopSources(root)).sha256 !== source.sha256) throw new Error('Desktop sources changed during qualification.');
        }
        result.status = 'passed';
    } finally {
        await writeFile(join(owner.directory, 'result.json'), JSON.stringify(result, null, 2));
    }
    console.log('Desktop session passed', result.phases);
}

await main();
