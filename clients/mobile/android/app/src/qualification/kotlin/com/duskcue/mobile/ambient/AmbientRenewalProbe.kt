// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

package com.duskcue.mobile.ambient

import java.util.concurrent.CompletableFuture
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import org.json.JSONObject

internal fun verifyRenewal(timers: AmbientTimers) {
    val start = "019a6275-6000-7000-8000-000000000011"
    val other = "019a6275-6000-7000-8000-000000000012"
    val identity = AmbientIdentity(mapOf("server_origin" to "https://localhost", "bearer_token" to "probe",
        "user_id" to start, "profile_id" to other, "scope_epoch" to "1:1"))
    val clock = AmbientClock(monotonic = { 500L }, wall = { 500L })
    val protocol = AmbientProtocol(identity, AmbientTransport(clock, timers), clock) { true }
    fun grant() = JSONObject().put("protocol", PROTOCOL).put("request_id", start).put("status", "renewed")
        .put("status_url", commandPath(start)).put("observed_at", "2026-12-27T00:00:00Z")
        .put("lease_deadline", "2026-12-27T00:01:00Z")
    val reply = AmbientReply(200, grant(), 0, null, null)
    check(clock.remaining(protocol.renewed(reply, start)) == 59500L)
    rejected { protocol.renewed(reply.copy(status = 202), start) }
    rejected { protocol.renewed(reply, other) }
    rejected { protocol.renewed(reply.copy(body = grant().put("status_url", commandPath(other))), start) }
    for (end in listOf("00:00:00.400", "00:01:00.001")) {
        rejected { protocol.renewed(reply.copy(body = grant().put("lease_deadline", "2026-12-27T${end}Z")), start) }
    }
    val record = AmbientRecord(AmbientScope("origin", start, start, "1", other, "2", "context"), start, other)
    val ready = AmbientReady(other, start, other, start, 0, 0)
    ready.verifyContinuity(record, ready)
    rejected { ready.copy(output = start).verifyContinuity(record, ready) }
    rejected { ready.copy(session = other).verifyContinuity(record, ready) }
    rejected { ready.copy(file = other).verifyContinuity(record, ready) }
    val pending = record.copy(operation = start)
    val changed = ready.copy(output = start)
    rejected { changed.verifyContinuity(pending, ready) }
    rejected { changed.verifyContinuity(record, ready, completedSeek = start) }
    rejected { ready.verifyContinuity(pending, ready, completedSeek = start) }
    changed.verifyContinuity(pending, ready, completedSeek = start)
    verifyLateReply(timers, reply, stop = false)
    verifyLateReply(timers, reply, stop = true)
}

private fun verifyLateReply(timers: AmbientTimers, reply: AmbientReply, stop: Boolean) {
    val lane = NativeLane("probe-renew", 1, timers)
    val entered = CountDownLatch(1)
    val release = CountDownLatch(1)
    val cancelled = CountDownLatch(1)
    val lost = CompletableFuture<Unit>()
    val accepted = AtomicInteger()
    val lease = AmbientLease(Any(), timers, lane, AmbientClock(), { 10000L }, {
        entered.countDown()
        check(release.await(12, TimeUnit.SECONDS))
        reply
    }, { accepted.incrementAndGet() }, { cancelled.countDown() }, { lost.complete(Unit) })
    try {
        lease.start()
        check(entered.await(5, TimeUnit.SECONDS))
        if (stop) lease.stop() else {
            lost.get(8, TimeUnit.SECONDS)
            check(cancelled.count == 0L)
        }
        check(!lease.idle() && !lane.drain().isDone)
    } finally {
        release.countDown()
        lane.drain().get(5, TimeUnit.SECONDS)
        lease.stop()
        lane.close().get(5, TimeUnit.SECONDS)
    }
    check(lease.idle() && accepted.get() == 0 && lost.isDone != stop)
}
