// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createFaultGateway } from './android-fault-gateway.mjs';
import { runAndroidApplication } from './android-app.mjs';
import { ambientStartLossStage } from './android-ambient-start-loss.mjs';
import { ambientSeekLossStage } from './android-ambient-seek-loss.mjs';
import { ambientStopLossStage } from './android-ambient-stop-loss.mjs';
import { ambientRenewalLossStage } from './android-ambient-renewal-loss.mjs';
import { verifyAmbientStorage } from './android-ambient-storage.mjs';

export async function runAndroidAmbientApplication(workspace, owner, fixture) {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    const channels = [fixture.channel, fixture.next_channel];
    if (!channels.every((value) => uuid.test(value)) || channels[0] === channels[1]) throw new Error('Use two exact owned ambient channels.');
    const credentials = [fixture.token, fixture.peer_token];
    const options = { scopeTokens: credentials, ambientChannels: channels };
    const http = await createFaultGateway(fixture, options);
    let secure;
    try {
        secure = await createFaultGateway(fixture, { ...options, tls: {
            cert: await readFile(join(workspace, 'clients/mobile/test/fixtures/relay-localhost-cert.pem')),
            key: await readFile(join(workspace, 'clients/mobile/test/fixtures/relay-localhost-key.pem')),
            minVersion: 'TLSv1.2',
        } });
        const witnesses = new Map([
            [ambientStartLossStage, secure.ambientLoss],
            [ambientSeekLossStage, secure.ambientSeek],
            [ambientStopLossStage, secure.ambientStop],
            [ambientRenewalLossStage, secure.ambientRenewal],
        ]);
        let httpOffset, startWitness, seekWitness, stopWitness, renewalWitness;
        let storageOffset, storageWitness;
        const result = await runAndroidApplication(workspace, owner, { ...fixture, origin: secure.origin, http_origin: http.origin }, {
            beforeStage(scenario) {
                if (scenario === 'ambient-storage') storageOffset = [secure.trace.length, http.trace.length];
                const witness = witnesses.get(scenario);
                if (!witness) return;
                httpOffset = http.trace.length;
                witness.arm();
            },
            afterStage(stage) {
                if (stage.scenario === 'ambient-storage') {
                    storageWitness = verifyAmbientStorage(stage, secure.trace.slice(storageOffset[0]), http.trace.slice(storageOffset[1]));
                }
                if (stage.scenario === ambientStartLossStage) {
                    const start = secure.ambientLoss.verify(stage, http.trace.slice(httpOffset));
                    startWitness = { start, output: stage.output };
                } else if (stage.scenario === ambientSeekLossStage) {
                    seekWitness = secure.ambientSeek.verify(stage, http.trace.slice(httpOffset));
                } else if (stage.scenario === ambientStopLossStage) {
                    stopWitness = secure.ambientStop.verify(stage, http.trace.slice(httpOffset));
                } else if (stage.scenario === ambientRenewalLossStage) {
                    renewalWitness = secure.ambientRenewal.verify(stage, http.trace.slice(httpOffset));
                }
            },
        });
        if (!startWitness || !seekWitness || !stopWitness || !renewalWitness) throw new Error('Ambient loss witnesses are incomplete.');
        if (!storageWitness) throw new Error('Ambient storage witness is incomplete.');
        await writeFile(join(owner.directory, 'ambient-storage.json'), JSON.stringify(storageWitness), { flag: 'wx' });
        const traces = [http.trace, secure.trace];
        const starts = traces.flat().filter((entry) => entry.method === 'POST' && entry.path === '/api/v1/playback-commands');
        if (!http.trace.some((entry) => entry.path === '/api/v1/playback-commands' && entry.status === 202)
            || !secure.trace.some((entry) => entry.path.endsWith('.m4s') && entry.complete)
            || starts.some((entry) => entry.status !== 202 || !entry.complete)
            || starts.filter((entry) => entry.dropped).length !== 1) throw new Error('Ambient native HTTP/HTTPS attribution is incomplete.');
        await writeFile(join(owner.directory, 'ambient-http.json'), JSON.stringify({
            starts: starts.length, http: http.trace, https: secure.trace,
        }));
        await writeFile(join(owner.directory, 'ambient-start-loss.json'), JSON.stringify(startWitness), { flag: 'wx' });
        await writeFile(join(owner.directory, 'ambient-seek-loss.json'), JSON.stringify(seekWitness), { flag: 'wx' });
        await writeFile(join(owner.directory, 'ambient-stop-loss.json'), JSON.stringify(stopWitness), { flag: 'wx' });
        await writeFile(join(owner.directory, 'ambient-renewal-loss.json'), JSON.stringify(renewalWitness), { flag: 'wx' });
        return result;
    } finally { await Promise.allSettled([http.close(), secure?.close()]).then(async (results) => {
        const failures = results.filter((result) => result.status === 'rejected');
        try { await writeFile(join(owner.directory, 'ambient-http-final.json'), JSON.stringify({ http: http.trace, https: secure?.trace ?? [] })); }
        catch (reason) { failures.push({ status: 'rejected', reason }); }
        if (failures.length) throw new AggregateError(failures.map((result) => result.reason), 'Ambient gateway cleanup is unconfirmed.');
    }); }
}
