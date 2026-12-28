// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

package com.duskcue.mobile.ambient

import java.util.concurrent.CompletableFuture

private fun AmbientOwner.reconcileJournal() {
    journal.drain().get()
    demand(!journal.failed, "journal_unavailable")
    val rt = runtime
    if (!discardJournal && rt == null) return
    val stored = journal.read().actual.get()
    val expected = rt?.pendingRecord ?: rt?.record
    val unsent = rt != null && !rt.dispatched && stored != null && stored == expected
    if (discardJournal || unsent || stored == null) {
        demand(discardJournal || stored != null || rt?.dispatched != true, "journal_unavailable")
        if (stored != null) journal.clear().actual.get()
        journalPresent = false
        rt?.record = null
        rt?.pendingRecord = null
        synchronized(lock) { if (runtime === rt) runtime = null }
        return
    }
    journalPresent = true
    if (rt == null || expected == null) {
        synchronized(lock) { if (runtime === rt) runtime = null }
        return
    }
    demand(rt.identity.cleanupSame(identity) || discardJournal, "scope_changed")
    demand(stored.start == expected.start && stored.scope == expected.scope, "journal_unavailable")
    rt.pendingRecord = null
    rt.record = stored
    rt.phase = "cleanup"
}

private fun AmbientOwner.retireIdleHost(epoch: Long) {
    onMain {
        if (epochs.get() == epoch && runtime == null && !AmbientApplication.hasPending()) host?.stopped()
        Unit
    }
}

internal fun AmbientOwner.fenceScope() {
    synchronized(lock) {
        if (scopeFence?.isDone == false) return
        val completion = CompletableFuture<Unit>()
        scopeFence = completion
        fun reconcile() {
            try {
                val work = cleanup.run(publish = { outcome -> if (outcome.isFailure) quarantined = true }) {
                    val epoch = epochs.get()
                    retireTrackedOutputs()
                    CompletableFuture.allOf(sampling.drain(), renewal.drain(), checkpoints.drain(), http.drain()).get()
                    reconcileJournal()
                    emit()
                    epoch
                }
                work.actual.whenComplete { epoch, failure ->
                    synchronized(lock) {
                        if (failure != null) { quarantined = true; completion.completeExceptionally(failure) }
                        else if (epoch != epochs.get()) reconcile()
                        else {
                            discardJournal = false
                            completion.complete(Unit)
                            retireIdleHost(epoch)
                        }
                    }
                    emit()
                }
            } catch (failure: Throwable) {
                quarantined = true
                completion.completeExceptionally(failure)
                emit()
            }
        }
        CompletableFuture.allOf(commands.drain(), checkpoints.drain(), sampling.drain(), renewal.drain(), http.drain(), journal.drain(), cleanup.drain())
            .whenComplete { _, error ->
                if (error != null) {
                    quarantined = true
                    completion.completeExceptionally(error)
                    emit()
                } else reconcile()
            }
    }
}
