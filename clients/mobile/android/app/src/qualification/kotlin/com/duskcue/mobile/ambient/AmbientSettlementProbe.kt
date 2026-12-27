// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

package com.duskcue.mobile.ambient

import org.json.JSONObject

internal fun verifySettlementReceipts(timers: AmbientTimers) {
    val id = "019a6275-6000-7000-8000-000000000001"
    val other = "019a6275-6000-7000-8000-000000000002"
    val identity = AmbientIdentity(mapOf("server_origin" to "https://localhost", "bearer_token" to "probe",
        "user_id" to id, "profile_id" to other, "scope_epoch" to "1:1"))
    val clock = AmbientClock()
    val protocol = AmbientProtocol(identity, AmbientTransport(clock, timers), clock) { true }
    val path = commandPath(id, "/settlement")
    fun receipt() = JSONObject().put("protocol", PROTOCOL).put("request_id", id).put("status_url", path)
        .put("observed_at", "2026-12-27T00:00:00Z").put("status", "settled")
        .put("admission_fenced", true).put("preparation_complete", true).put("parent_released", true)
    fun read(body: JSONObject) = protocol.settled(AmbientReply(200, body, 0, null, null), id)
    val accepted = AmbientReply(202, receipt(), 0, null, path)
    check(protocol.settled(accepted, id, withdrawal = true))
    check(read(receipt().put("parent_released", JSONObject.NULL)))
    check(!read(receipt().put("status", "pending").put("parent_released", false)))
    rejected { protocol.settled(accepted, id) }
    rejected { protocol.settled(accepted.copy(status = 200), id, withdrawal = true) }
    rejected { protocol.settled(accepted.copy(location = null), id, withdrawal = true) }
    rejected { protocol.settled(accepted.copy(location = commandPath(other, "/settlement")), id, withdrawal = true) }
    rejected { read(receipt().put("request_id", other)) }
    rejected { read(receipt().put("status_url", commandPath(other, "/settlement"))) }
    rejected { read(receipt().apply { remove("parent_released") }) }
    for (key in listOf("admission_fenced", "preparation_complete", "parent_released")) {
        rejected { read(receipt().put(key, false)) }
        rejected { read(receipt().put(key, "true")) }
    }
}
