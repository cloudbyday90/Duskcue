// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

mod executor;

use super::{commands, desktop_builder};
use serde_json::json;
use std::{
    env, fs,
    path::Path,
    sync::mpsc,
    thread,
    time::{Duration, Instant},
};
use tauri::Listener;

const FIRST: &str = "https://one.invalid";
const SECOND: &str = "https://two.invalid";

fn lookup(origin: &str) -> commands::SessionTokenLookup {
    serde_json::from_value(json!({"server_origin":origin})).unwrap()
}

fn write(origin: &str, token: &str) -> Result<(), String> {
    commands::write_session_token(
        serde_json::from_value(json!({
            "server_origin":origin, "token":token
        }))
        .unwrap(),
    )
}

fn unavailable() {
    let expected = "Secure credential storage unavailable.";
    assert!(matches!(commands::read_session_token(lookup(FIRST)), Err(e) if e == expected));
    assert!(matches!(write(FIRST, "unsaved"), Err(e) if e == expected));
    assert!(matches!(commands::clear_session_token(lookup(FIRST)), Err(e) if e == expected));
}

fn read_back() {
    assert!(
        commands::read_session_token(lookup(FIRST))
            .unwrap()
            .as_deref()
            == Some("replacement")
    );
    assert!(
        commands::read_session_token(lookup(SECOND))
            .unwrap()
            .as_deref()
            == Some("independent")
    );
}

fn wait_for(name: &str) {
    let deadline = Instant::now() + Duration::from_secs(25);
    while !Path::new(name).exists() {
        assert!(Instant::now() < deadline, "Timed out waiting for {name}");
        thread::sleep(Duration::from_millis(40));
    }
}

fn primary() {
    let mut context = tauri::generate_context!();
    context.config_mut().app.windows.clear();
    let app = desktop_builder().any_thread().build(context).unwrap();
    let (send, events) = mpsc::channel();
    app.listen("duskcue://navigate", move |event| {
        send.send(event.payload().to_owned()).unwrap();
    });

    assert!(
        commands::read_session_token(lookup(FIRST))
            .unwrap()
            .is_none()
    );
    write(FIRST, "initial").unwrap();
    write(SECOND, "independent").unwrap();
    assert!(
        commands::read_session_token(lookup(FIRST))
            .unwrap()
            .as_deref()
            == Some("initial")
    );
    write(FIRST, "replacement").unwrap();
    read_back();
    fs::write("/tmp/stored", []).unwrap();
    wait_for("/tmp/verified");
    commands::clear_session_token(lookup(SECOND)).unwrap();
    commands::clear_session_token(lookup(SECOND)).unwrap();
    assert!(
        commands::read_session_token(lookup(SECOND))
            .unwrap()
            .is_none()
    );
    assert!(
        commands::read_session_token(lookup(FIRST))
            .unwrap()
            .as_deref()
            == Some("replacement")
    );

    for title in ["Rejected", "Accepted"] {
        commands::show_native_notification(
            app.handle().clone(),
            serde_json::from_value(json!({
                "title": title,
                "body": "Desktop bus check",
                "link": "duskcue://live-tv?fixture=private-navigation"
            }))
            .unwrap(),
        )
        .unwrap();
        wait_for(&format!("/tmp/{title}"));
    }
    fs::write("/tmp/ready", []).unwrap();
    wait_for("/tmp/forwarded");
    let value = events.recv_timeout(Duration::from_secs(2)).unwrap();
    assert_eq!(
        serde_json::from_str::<serde_json::Value>(&value).unwrap(),
        json!({"route":"/live-tv","source":"deep_link"})
    );
    assert!(matches!(
        events.recv_timeout(Duration::from_millis(300)),
        Err(mpsc::RecvTimeoutError::Timeout)
    ));
    fs::write("/tmp/observed", []).unwrap();
    wait_for("/tmp/service-lost");
    unavailable();
}

fn lose_bus() {
    write(FIRST, "before-disconnect").unwrap();
    assert!(
        commands::read_session_token(lookup(FIRST))
            .unwrap()
            .as_deref()
            == Some("before-disconnect")
    );
    fs::write("/tmp/connected", []).unwrap();
    wait_for("/tmp/bus-lost");
    unavailable();
}

#[test]
#[ignore = "Run only via the isolated desktop-bus-linux fixture"]
fn private_session() {
    assert!(Path::new("/.dockerenv").is_file());
    assert_eq!(env::var("HOME").unwrap(), "/tmp/home");
    assert_eq!(
        env::var("DBUS_SESSION_BUS_ADDRESS").unwrap(),
        "unix:path=/tmp/runtime/bus"
    );
    let phase = env::var("DUSKCUE_FIXTURE_PHASE").unwrap();
    match phase.as_str() {
        "executor" => executor::verify(),
        "cold" => unavailable(),
        "reader" => read_back(),
        "primary" => primary(),
        "connected" => lose_bus(),
        _ => panic!("Unexpected fixture phase"),
    }
    fs::write(format!("/tmp/{phase}.complete"), []).unwrap();
}
