// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.


package com.duskcue.mobile.ambient

import android.os.Looper
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

internal fun beforeAmbientRelease() = AmbientScopeProbe.await("release")

internal fun beforeAmbientCommit(record: AmbientRecord) {
    if (record.phase == "active") AmbientScopeProbe.await("active")
    if (record.phase == "uncertain" && record.output == null) AmbientScopeProbe.await("unsent")
}

internal object AmbientScopeProbe {
    private class Gate(val point: String) {
        val entered = AtomicBoolean()
        val resume = CountDownLatch(1)
        @Volatile var expired = false
    }
    @Volatile private var gate: Gate? = null

    fun arm(point: String) {
        check(gate == null && point in setOf("unsent", "active", "release"))
        gate = Gate(point)
    }

    fun await(point: String) {
        val current = gate ?: return
        if (current.point != point || !current.entered.compareAndSet(false, true)) return
        check(Looper.myLooper() != Looper.getMainLooper())
        if (!current.resume.await(20, TimeUnit.SECONDS)) current.expired = true
    }

    fun release() {
        val current = checkNotNull(gate)
        gate = null
        current.resume.countDown()
        check(!current.expired)
    }

    fun observed(owner: AmbientOwner, fenced: Boolean): Boolean {
        val current = checkNotNull(gate)
        check(!current.expired)
        if (!current.entered.get()) return false
        if (!fenced) return true
        synchronized(owner.lock) {
            if (owner.scopeFence?.isDone != false) return false
            val rt = checkNotNull(owner.runtime)
            check(rt.cleanupOnly && !rt.playIntent && !owner.current(rt) && owner.fallback == null)
            val status = owner.status()
            check(status["cleanup_pending"] == true && status["is_playing"] == false)
            check(listOf("channel_id", "channel_name", "media_item_id", "request_id", "output_revision")
                .all { status[it] == null })
            check(owner.mediaSession() == null)
            if (current.point == "release") {
                val output = checkNotNull(rt.output)
                val facade = checkNotNull(output.facade)
                check(owner.outputs.contains(output) && owner.cleanup.count() > 0)
                check(!output.sample().getNow(null).playing && facade.currentMediaItem == null)
                check(!facade.playWhenReady && facade.availableCommands.size() == 0)
            } else {
                check(owner.journal.pending() && rt.output == null)
                check(rt.dispatched == (current.point == "active"))
            }
            val identity = owner.identity ?: return true
            val refusal = runCatching {
                owner.start(mapOf("server_origin" to identity.origin, "bearer_token" to identity.bearer,
                    "user_id" to identity.account, "profile_id" to identity.profile, "scope_epoch" to identity.epoch,
                    "channel_id" to rt.channel, "channel_name" to "Qualification"))
            }.exceptionOrNull()
            check((refusal as? AmbientFailure)?.code == "ambient_cleanup_pending")
            return true
        }
    }
}
