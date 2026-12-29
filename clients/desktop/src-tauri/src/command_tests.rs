// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::commands::{NetworkMode, normalize_server_origin};

#[test]
fn credential_origins_use_the_public_port_and_preserve_the_scheme() {
    for input in ["HTTPS://One.invalid", "https://one.invalid:48027/path"] {
        assert_eq!(
            normalize_server_origin(input.into(), NetworkMode::Local).unwrap(),
            "https://one.invalid:48027"
        );
    }
    assert_eq!(
        normalize_server_origin("one.invalid".into(), NetworkMode::Local).unwrap(),
        "http://one.invalid:48027"
    );
}

#[test]
fn internal_ports_and_insecure_exposed_origins_remain_unavailable() {
    for input in [
        "one.invalid:48028",
        "https://one.invalid:9000",
        "file:///tmp/test",
    ] {
        assert!(normalize_server_origin(input.into(), NetworkMode::Local).is_err());
    }
    assert!(normalize_server_origin("http://one.invalid".into(), NetworkMode::Exposed).is_err());
}
