// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{media::types::UpdateMediaItemRequest, system::types::ScheduledTaskRunResponse};
use crate::services::scheduler::ScheduledTaskRunRow;
use serde_json::{Value, json};
use uuid::Uuid;

fn task_run(start: &str) -> Value {
    json!({
        "id": Uuid::now_v7(),
        "scheduled_task_id": Uuid::now_v7(),
        "trigger_type": "scheduled",
        "state": "running",
        "started_at": start,
        "completed_at": null,
        "stats": {}
    })
}

#[test]
fn task_run_preserves_utc_precision_offsets_and_nulls() {
    for (start, expected) in [
        ("2016-12-31T23:59:60Z", "2016-12-31T23:59:60Z"),
        ("2026-01-01T00:15:00+05:45", "2025-12-31T18:30:00Z"),
        ("2026-03-08T01:59:59.12-05:00", "2026-03-08T06:59:59.120Z"),
        (
            "2026-03-08T03:00:00.1234-04:00",
            "2026-03-08T07:00:00.123400Z",
        ),
        (
            "2026-11-01T01:30:00.1234567-04:00",
            "2026-11-01T05:30:00.123456700Z",
        ),
        ("2026-11-01T01:30:00.000-05:00", "2026-11-01T06:30:00Z"),
    ] {
        let row: ScheduledTaskRunRow = serde_json::from_value(task_run(start)).unwrap();
        let response = serde_json::to_value(ScheduledTaskRunResponse::from(row)).unwrap();
        assert_eq!(response["started_at"], expected, "{start}");
        assert_eq!(response.get("completed_at"), Some(&Value::Null));
    }

    let mut run = task_run("2026-11-01T01:30:00-04:00");
    run["completed_at"] = json!("2026-11-01T01:30:00-05:00");
    run["state"] = json!("completed");
    let row: ScheduledTaskRunRow = serde_json::from_value(run).unwrap();
    let response = serde_json::to_value(ScheduledTaskRunResponse::from(row)).unwrap();
    assert_eq!(response["started_at"], "2026-11-01T05:30:00Z");
    assert_eq!(response["completed_at"], "2026-11-01T06:30:00Z");

    for invalid in [
        "2026-11-01T01:30:00",
        "2026-02-29T00:00:00Z",
        "2026-01-01T00:00:00+25:00",
    ] {
        assert!(serde_json::from_value::<ScheduledTaskRunRow>(task_run(invalid)).is_err());
    }
}

#[test]
fn media_dates_are_calendar_days() {
    let update = |date: &str| {
        serde_json::from_value::<UpdateMediaItemRequest>(json!({"premiere_date": date}))
    };
    let request = update("2024-02-29").unwrap();
    assert_eq!(
        serde_json::to_value(request.premiere_date).unwrap(),
        "2024-02-29"
    );
    assert!(request.end_date.is_none());
    for invalid in ["2026-02-29", "2024-02-29T00:00:00Z", "2024-02-29-05:00"] {
        assert!(update(invalid).is_err(), "{invalid}");
    }
}
