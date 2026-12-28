// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

package com.duskcue.mobile.ambient

import org.json.JSONObject

internal fun AmbientRuntime.leaseValid(clock: AmbientClock) = try {
    deadline?.let { clock.remaining(it) in 1..60000 } == true
} catch (_: Exception) { false }

internal fun AmbientOwner.commandCurrent(rt: AmbientRuntime) =
    current(rt) && rt.commandVersion == rt.leaseVersion

internal fun AmbientOwner.startRenewal(rt: AmbientRuntime) {
    demand(commandCurrent(rt) && !rt.leaseLost && rt.leaseValid(clock), "lease_uncertain")
    val id = rt.record?.start ?: throw AmbientFailure("no_viewer")
    fun authorized() = current(rt) && rt.record?.start == id && !rt.leaseLost
    if (rt.lease == null) rt.lease = AmbientLease(lock, timers, renewal, clock,
        remaining = { if (authorized()) rt.deadline?.let(clock::remaining) ?: -1 else -1 },
        renew = {
            demand(authorized(), "scope_changed")
            rt.protocol.call("POST", commandPath(id, "/renew"), JSONObject(), renew = true)
        },
        accept = { reply ->
            demand(authorized(), "scope_changed")
            rt.deadline = rt.protocol.renewed(reply, id)
        },
        cancel = http::cancelRenewal,
        uncertain = { error ->
            if (authorized()) {
                rt.leaseVersion++
                rt.leaseLost = true
                rt.deadline = null
                rt.sampleTimer?.close()
                rt.sample = null
                http.cancelRenewal()
                http.cancelCommands()
                fail(rt, AmbientFailure("lease_uncertain", retryMs = ambientFailure(error)?.retryMs ?: 0))
            }
        })
    rt.lease!!.start()
}

internal fun AmbientOwner.awaitLeaseRetirement(rt: AmbientRuntime) {
    renewal.drain().get()
    sampling.drain().get()
    checkpoints.drain().get()
    http.drainRegular().get()
    cleanup.drain().get()
    synchronized(lock) {
        demand(commandCurrent(rt) && !quarantined && !http.failed && rt.output == null &&
            outputs.isEmpty() && rt.lease?.idle() == true, "ambient_cleanup_pending")
    }
}

internal fun AmbientOwner.authorizePlay(rt: AmbientRuntime) {
    synchronized(lock) {
        demand(commandCurrent(rt) && rt.ready != null && rt.phase == "ready" && rt.leaseValid(clock) &&
            !quarantined && !http.failed && rt.record?.operation == null, "viewer_unavailable")
        if (rt.leaseLost) {
            demand(rt.output == null && outputs.isEmpty(), "ambient_cleanup_pending")
            rt.leaseLost = false
            startRenewal(rt)
        }
        rt.requiresPlay = false
        rt.playIntent = true
    }
}

internal fun AmbientReady.verifyContinuity(record: AmbientRecord, previous: AmbientReady?, completedSeek: String? = null) {
    if (completedSeek == null) {
        demand(record.output == null || output == record.output, "unexpected_output")
    } else {
        demand(record.operation != null && completedSeek != record.output && output == completedSeek, "seek_output_unconfirmed")
    }
    demand(previous == null || file == previous.file && session == previous.session && item == previous.item, "unexpected_viewer")
}
