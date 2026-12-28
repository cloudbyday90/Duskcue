// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import { ambientStartLossStage } from './android-ambient-start-loss.mjs';
import { ambientSeekLossStage } from './android-ambient-seek-loss.mjs';
import { ambientStopLossStage } from './android-ambient-stop-loss.mjs';
import { ambientRenewalLossStage } from './android-ambient-renewal-loss.mjs';

export const ambientStages = Object.freeze([ambientRenewalLossStage, 'ambient-background', 'ambient-controls', 'ambient-advance',
    'ambient-cold-retain', 'ambient-cold-restore', 'ambient-storage', 'ambient-scope', 'ambient-concurrency',
    ambientStartLossStage, ambientSeekLossStage, ambientStopLossStage]);
const flags = Object.freeze({
    'ambient-background': ['native_http_tls', 'negative_tls', 'owned_probe_completion', 'background_renewal', 'unsupported_sources_refused', 'strict_formats'],
    'ambient-controls': ['paused_renewal', 'same_viewer_seek', 'paused_intent', 'stale_sdk_notifications_refused', 'current_sdk_notifications_applied'],
    'ambient-advance': ['natural_advance', 'replacement_cleanup'],
    'ambient-cold-retain': ['retained_for_process_death'],
    'ambient-cold-restore': ['cleanup_only_restore', 'missed_lease_refused'],
    'ambient-storage': ['late_unsent_clear', 'server_boundary', 'active_cleanup_only'],
    'ambient-scope': ['profile_cleanup_only', 'strong_scope_clear', 'release_barrier'],
    'ambient-concurrency': ['independent_interactive'],
    [ambientStartLossStage]: ['lost_start_retained', 'checked_without_playback', 'explicit_play_decoded'],
    [ambientSeekLossStage]: ['lost_seek_retained', 'failed_viewer_read_retained', 'checked_without_playback', 'explicit_play_decoded'],
    [ambientStopLossStage]: ['lost_stop_retained', 'replacement_refused', 'read_only_settlement', 'host_released'],
    [ambientRenewalLossStage]: ['lost_renewal_retained', 'checked_without_renewal', 'explicit_play_decoded', 'expired_viewer_refused'],
});
export function ambientFlags(scenario) {
    if (!ambientStages.includes(scenario)) throw new Error('Unknown ambient stage.');
    return ['native_owner', ...flags[scenario], ...scenario.endsWith('-retain') ? [] : ['confirmed_cleanup']];
}
