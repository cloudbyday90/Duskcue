// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

package com.duskcue.mobile.ambient

internal class AmbientLease(
    private val gate: Any,
    private val timers: AmbientTimers,
    private val lane: NativeLane,
    private val clock: AmbientClock,
    private val remaining: () -> Long,
    private val renew: () -> AmbientReply,
    private val accept: (AmbientReply) -> Unit,
    private val cancel: () -> Unit,
    private val uncertain: (Throwable) -> Unit,
) {
    private var timer: AutoCloseable? = null
    private var epoch = 0L
    private var pending = false
    private var last = 0L

    fun start() = synchronized(gate) {
        if (timer == null) {
            last = clock.now()
            schedule(++epoch)
        }
    }

    fun stop() = synchronized(gate) {
        epoch++
        timer?.close()
        timer = null
        pending = false
    }

    fun idle() = synchronized(gate) { timer == null && !pending && lane.count() == 0 }

    private fun schedule(expected: Long) {
        timer = timers.after(1000) { tick(expected) }
    }

    private fun lose(error: Throwable) {
        stop()
        uncertain(error)
    }

    private fun tick(expected: Long) {
        synchronized(gate) {
            if (expected != epoch) return
            timer = null
            try {
                val left = remaining()
                val elapsed = clock.now() - last
                if (left <= 0 || elapsed > 60000) return lose(AmbientFailure("lease_uncertain"))
                if (!pending && (elapsed >= 15000 || left <= 15000)) {
                    pending = true
                    last = clock.now()
                    val work = lane.run(cancel = cancel, action = renew)
                    work.result.whenComplete { reply, error -> finish(expected, reply, error) }
                }
                if (expected == epoch) schedule(expected)
            } catch (error: Exception) {
                lose(error)
            }
        }
    }

    private fun finish(expected: Long, reply: AmbientReply?, error: Throwable?) {
        synchronized(gate) {
            if (expected != epoch) return
            pending = false
            if (error != null) return lose(error)
            try {
                demand(remaining() > 0, "lease_uncertain")
                accept(requireNotNull(reply))
            } catch (failure: Exception) {
                lose(failure)
            }
        }
    }
}
