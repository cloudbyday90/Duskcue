// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

package com.duskcue.mobile.ambient

import org.json.JSONObject
import java.util.concurrent.CompletableFuture

internal fun AmbientOwner.statusRead(rt: AmbientRuntime, suffix: String = "", cleanup: Boolean = false): AmbientReply {
    val delay = 1000 - (clock.now() - rt.statusAt)
    if (delay > 0) {
        val elapsed = CompletableFuture<Unit>()
        timers.after(delay) { elapsed.complete(Unit) }
        elapsed.get()
    }
    demand(if (cleanup) current(rt, true) else commandCurrent(rt), "scope_changed")
    rt.statusAt = clock.now()
    return rt.protocol.call("GET", commandPath(rt.record!!.start, suffix), cleanup = cleanup)
}

internal fun AmbientOwner.monitor(rt: AmbientRuntime, once: Boolean) {
    val until = clock.now() + 60000
    do {
        demand(commandCurrent(rt), "scope_changed")
        val record = rt.record ?: throw AmbientFailure("no_viewer")
        val operation = record.operation
        if (operation == null) {
            adopt(rt, rt.protocol.receipt(statusRead(rt), record.start))
            if (rt.phase !in setOf("preparing", "changing", "stopping", "withdrawing")) return
        } else {
            val reply = statusRead(rt, "/operations/$operation")
            demand(commandCurrent(rt) && reply.status == 200, "operation_unconfirmed")
            val value = reply.body
            demand(value.text("protocol") == PROTOCOL && value.uuid("request_id", true) == record.start && value.uuid("operation_id", true) == operation)
            expectedResource(rt.identity.origin, value.text("status_url"), commandPath(record.start, "/operations/$operation"))
            val state = value.text("status", 32)
            demand(state in setOf("unknown", "accepted", "preparing", "completed", "failed", "retiring", "cancelled", "uncertain"))
            val complete = value.flag("cleanup_complete")
            if (state == "completed") {
                val replacement = value.uuid("output_revision", true)
                demand(replacement != record.output, "invalid_seek_output")
                val receipt = rt.protocol.receipt(statusRead(rt), record.start)
                demand(receipt.ready != null, "seek_output_unconfirmed")
                adopt(rt, receipt, completedSeek = replacement)
                return
            }
            if (state in setOf("failed", "cancelled") && complete) {
                val receipt = rt.protocol.receipt(statusRead(rt), record.start)
                if (receipt.ready == null) save(rt, record.copy(operation = null))
                adopt(rt, receipt)
                return
            }
            rt.phase = if (state in setOf("unknown", "uncertain", "failed", "cancelled")) "uncertain" else "changing"
            emit()
            if (rt.phase == "uncertain") { rt.requiresPlay = true; return }
        }
    } while (!once && clock.now() < until)
}

internal fun AmbientOwner.scheduleSamples(rt: AmbientRuntime) {
    rt.sampleTimer?.close()
    if (!current(rt) || rt.output == null || rt.phase != "ready") return
    rt.sampleTimer = timers.after(1000) {
        if (!current(rt) || rt.output == null || rt.phase != "ready") return@after
        val output = rt.output ?: return@after
        val work = try { sampling.run { output.sample().get() } } catch (error: Throwable) { fail(rt, error); return@after }
        work.actual.whenComplete { value, error ->
            synchronized(lock) {
                if (!current(rt) || rt.output !== output || rt.phase != "ready" || rt.leaseLost) return@whenComplete
                if (error != null) fail(rt, error) else {
                    rt.sample = value
                    sendCheckpoint(rt)
                    emit()
                    scheduleSamples(rt)
                }
            }
        }
    }
}

internal fun AmbientOwner.sendCheckpoint(rt: AmbientRuntime) {
    synchronized(lock) {
        val ready = rt.ready ?: return
        val sample = rt.sample ?: return
        val state = if (sample.buffering) "buffering" else if (!rt.playIntent || !sample.playing) "paused" else "playing"
        if (rt.busy || rt.phase != "ready" || !outputCurrent(rt, ready.output) || rt.progressUncertain || checkpoints.count() > 0 ||
            clock.now() - rt.checkpointAt < 15000 && state == rt.checkpointState) return
        rt.checkpointState = state
        rt.checkpointAt = clock.now()
        val record = rt.record ?: return
        val sequence = ++rt.checkpointSequence
        val body = JSONObject().put("protocol", PROTOCOL).put("output_revision", ready.output).put("sequence", sequence)
            .put("position_ms", sample.position).put("playback_state", state)
        fun failed() {
            if (runtime === rt && rt.identity.same(identity) && rt.record?.output == ready.output &&
                (rt.token == epochs.get() || rt.cleanupToken == epochs.get())) {
                rt.progressUncertain = true
                emit()
            }
        }
        checkpoints.run(publish = { outcome -> if (outcome.isFailure) failed() }) {
            val reply = rt.protocol.call("POST", commandPath(record.start, "/checkpoint"), body)
            demand(current(rt) && rt.record?.output == ready.output, "stale_output")
            val value = reply.body
            demand(value.text("protocol") == PROTOCOL && value.uuid("request_id", true) == record.start && value.uuid("output_revision", true) == ready.output &&
                value.number("sequence", 9007199254740991) == sequence && value.number("position_ms") == sample.position && value.text("playback_state") == state)
        }.result.whenComplete { _, error -> if (error != null) failed() }
    }
}
