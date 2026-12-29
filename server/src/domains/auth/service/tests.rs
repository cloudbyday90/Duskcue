// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{format_user_code, normalize_device_user_code, requires_profile_selection};

#[test]
fn normalizes_formatted_device_codes_case_insensitively() {
    assert_eq!(normalize_device_user_code("wdjb-mjht"), "WDJBMJHT");
    assert_eq!(normalize_device_user_code("WDJB MJHT"), "WDJBMJHT");
}

#[test]
fn formats_device_codes_in_two_equal_groups() {
    assert_eq!(format_user_code("WDJBMJHT"), "WDJB-MJHT");
}

#[test]
fn requires_a_choice_only_for_unremembered_multi_profile_sessions() {
    assert!(requires_profile_selection(false, 2));
    assert!(!requires_profile_selection(true, 2));
    assert!(!requires_profile_selection(false, 1));
}
