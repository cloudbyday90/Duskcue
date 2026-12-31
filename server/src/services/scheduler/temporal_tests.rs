// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::compute_next_run;
use chrono::{DateTime, Utc};

fn utc(value: &str) -> DateTime<Utc> {
    value.parse().unwrap()
}

#[test]
fn cron_is_exclusive_and_stays_in_utc_across_clock_changes() {
    for (cron, from, expected) in [
        ("0 2 * * 0", "2026-03-01T02:00:00Z", "2026-03-08T02:00:00Z"),
        (
            "0 7 * * *",
            "2026-03-08T01:59:59-05:00",
            "2026-03-08T07:00:00Z",
        ),
        (
            "30 * * * *",
            "2026-11-01T01:30:00-04:00",
            "2026-11-01T06:30:00Z",
        ),
        (
            "30 * * * *",
            "2026-11-01T01:30:00-05:00",
            "2026-11-01T07:30:00Z",
        ),
        ("0 0 29 2 *", "2027-03-01T00:00:00Z", "2028-02-29T00:00:00Z"),
        ("0 0 1 * *", "2026-12-31T23:59:59Z", "2027-01-01T00:00:00Z"),
    ] {
        assert_eq!(
            compute_next_run(Some(cron), Some(10), &utc(from)),
            utc(expected),
            "{cron} after {from}"
        );
    }
}

#[test]
fn intervals_and_fallbacks_preserve_elapsed_time_and_fractions() {
    let spring = utc("2026-03-08T01:59:59.123456-05:00");
    assert_eq!(
        compute_next_run(None, Some(1), &spring),
        utc("2026-03-08T03:00:00.123456-04:00")
    );
    let autumn = utc("2026-11-01T01:30:00.123456-04:00");
    assert_eq!(
        compute_next_run(Some("invalid"), Some(900), &autumn),
        utc("2026-11-01T05:45:00.123456Z")
    );
    for cron in [None, Some("invalid")] {
        assert_eq!(
            compute_next_run(cron, None, &autumn),
            utc("2026-11-01T01:30:00.123456-05:00")
        );
    }
}
