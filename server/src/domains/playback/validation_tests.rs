// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::types::{HeartbeatRequest, PreparePlaybackRequest};
use serde_json::json;
use uuid::Uuid;
use validator::{Validate, ValidationErrorsKind};

#[test]
fn nested_observations_preserve_the_failing_index() {
    let request = |length| {
        serde_json::from_value::<PreparePlaybackRequest>(json!({
            "media_item_id": Uuid::now_v7(),
            "source_capabilities": {
                "version": 1, "source_revision": "r".repeat(64),
                "observations": [
                    {"candidate_id":"first","status":"reported"},
                    {"candidate_id":"x".repeat(length),"status":"reported"}
                ]
            }
        }))
        .unwrap()
    };
    request(32).validate().unwrap();
    let errors = request(33).validate().unwrap_err();
    let ValidationErrorsKind::Struct(selection) = &errors.errors()["selection"] else {
        panic!("expected nested selection errors");
    };
    let ValidationErrorsKind::Struct(report) = &selection.errors()["source_capabilities"] else {
        panic!("expected nested capabilities errors");
    };
    let ValidationErrorsKind::List(observations) = &report.errors()["observations"] else {
        panic!("expected indexed observation errors");
    };
    assert_eq!(observations.len(), 1);
    let fields = observations[&1].field_errors();
    assert_eq!(fields.len(), 1);
    assert_eq!(fields["candidate_id"][0].code, "length");
}

#[test]
fn playback_distinguishes_missing_and_out_of_range_values() {
    let selection = serde_json::from_value::<PreparePlaybackRequest>(json!({
        "media_item_id": Uuid::now_v7()
    }))
    .unwrap();
    selection.validate().unwrap();
    let heartbeat = |value| serde_json::from_value::<HeartbeatRequest>(value).unwrap();
    let session = Uuid::now_v7();
    heartbeat(json!({"session_id": session}))
        .validate()
        .unwrap();
    heartbeat(json!({"session_id": session, "position_ms": 0}))
        .validate()
        .unwrap();
    let errors = heartbeat(json!({"position_ms": -1}))
        .validate()
        .unwrap_err();
    let fields = errors.field_errors();
    assert_eq!(fields.len(), 2);
    assert_eq!(fields["session_id"][0].code, "required");
    assert_eq!(fields["position_ms"][0].code, "range");
}
