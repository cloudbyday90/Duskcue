// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { androidTcpMapping } from './android-evidence.mjs';
import { observationFailure } from './android-observation.mjs';

export function androidDebugForward(owner, port, directory, command, isListening, measure) {
    let attempted = false, established = false;
    function matches(table) {
        try { return androidTcpMapping(table, port, owner.serial); }
        catch { throw observationFailure('mismatch'); }
    }
    const inventory = () => owner.command(['forward', '--list'], { bytes: 65536 });
    return {
        async open() {
            await measure('launch', 'inventory', async () => {
                if (matches(await command(['forward', '--list']))) throw observationFailure('occupied');
            });
            await measure('launch', 'forward', async () => {
                attempted = true;
                await command(['forward', '--no-rebind', `tcp:${port}`, `tcp:${port}`]);
                established = true;
            });
        },
        async verify(phase) {
            await measure(phase, 'mapping', async () => {
                if (!matches(await command(['forward', '--list']))) throw observationFailure('missing');
            });
        },
        async close() {
            if (!attempted) return;
            const present = await measure('cleanup', 'inventory', async () => {
                const found = matches(await inventory());
                if (established && !found) throw observationFailure('missing');
                return found;
            });
            if (present) await measure('cleanup', 'remove', () => owner.command(['forward', '--remove', `tcp:${port}`]));
            await measure('cleanup', 'mapping', async () => {
                if (matches(await inventory())) throw observationFailure('occupied');
            });
            await measure('cleanup', 'listener', async () => {
                const deadline = Date.now() + 5000;
                while (await isListening(port) && Date.now() < deadline) await delay(50);
                if (await isListening(port)) throw observationFailure('timeout');
            });
            attempted = false;
            await measure('cleanup', 'evidence', () => writeFile(join(directory, 'debug-mappings.json'),
                JSON.stringify({ present, removed: present, absent: true, listenerClosed: true })), 'io');
        },
    };
}
