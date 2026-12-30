// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{desktop_builder, shell};
use gtk::glib::variant::ToVariant;
use raw_window_handle::{HandleError, HasDisplayHandle, RawDisplayHandle};
use serde_json::{Value, json};
use std::{env, fs, path::Path, sync::mpsc};
use tauri::{Listener, WebviewWindowBuilder};

mod layout;

fn check_strings() {
    let values = ["Duskcue", "café", "東京", "🎞", "Ω"].to_variant();
    let mut strings = values.array_iter_str().unwrap();
    assert_eq!(strings.next(), Some("Duskcue"));
    assert_eq!(strings.next_back(), Some("Ω"));
    assert_eq!(strings.nth(1), Some("東京"));
    assert_eq!(strings.next_back(), Some("🎞"));
    assert_eq!(strings.next(), None);
    assert_eq!(values.array_iter_str().unwrap().last(), Some("Ω"));
}

fn marker(phase: &str, name: &str) {
    fs::File::create_new(format!("/tmp/{phase}.{name}")).unwrap();
}

fn check_x11_reopen(window: &tauri::WebviewWindow) {
    let authority = "/tmp/runtime/fixture.xauth";
    let held = "/tmp/runtime/held.xauth";
    assert_eq!(env::var("XAUTHORITY").unwrap(), authority);
    fs::rename(authority, held).unwrap();
    let unavailable = matches!(window.display_handle(), Err(HandleError::Unavailable));
    fs::rename(held, authority).unwrap();
    assert!(unavailable);
    assert!(matches!(
        window.display_handle().unwrap().as_raw(),
        RawDisplayHandle::Xlib(handle) if handle.display.is_some()
    ));
}

#[test]
#[ignore = "Run only via the isolated desktop-bus-linux fixture"]
fn private_display() {
    assert!(Path::new("/.dockerenv").is_file());
    assert_eq!(env::var("HOME").unwrap(), "/tmp/home");
    assert_eq!(
        env::var("DBUS_SESSION_BUS_ADDRESS").unwrap(),
        "unix:path=/tmp/runtime/bus"
    );
    let phase = match env::var("GDK_BACKEND").unwrap().as_str() {
        "x11" => "x11",
        "wayland" => "wayland",
        _ => panic!("Unexpected display"),
    };
    check_strings();
    gtk::init().unwrap();
    layout::verify();
    marker(phase, "layout");
    let mut context = tauri::generate_context!();
    context.config_mut().build.dev_url = Some("http://127.0.0.1:5173".parse().unwrap());
    let main = context.config_mut().app.windows.remove(0);
    assert_eq!(main.label, "main");
    let (send, events) = mpsc::channel();
    let app = desktop_builder()
        .any_thread()
        .setup(move |app| {
            let window = WebviewWindowBuilder::from_config(app, &main)?
                .on_document_title_changed(move |_, title| {
                    if title == "Duskcue shell verified" {
                        marker(phase, "page");
                    }
                })
                .build()?;
            match window.display_handle()?.as_raw() {
                RawDisplayHandle::Xlib(handle) if phase == "x11" => {
                    assert!(handle.display.is_some());
                    check_x11_reopen(&window);
                }
                RawDisplayHandle::Wayland(_) if phase == "wayland" => {}
                _ => panic!("Unexpected display handle"),
            }
            shell::setup(app)?;
            assert!(app.tray_by_id("main").is_some());
            for event in ["duskcue://navigate", "duskcue://server-status"] {
                let send = send.clone();
                app.listen(event, move |message| {
                    let value: Value = serde_json::from_str(message.payload()).unwrap();
                    send.send((event, value)).unwrap();
                    if event == "duskcue://server-status" {
                        marker(phase, "status");
                    }
                });
            }
            Ok(())
        })
        .build(context)
        .unwrap();
    assert_eq!(app.run_return(|_, _| {}), 0);
    assert_eq!(
        events.try_iter().collect::<Vec<_>>(),
        [
            (
                "duskcue://navigate",
                json!({"route":"/settings","source":"tray"})
            ),
            ("duskcue://server-status", json!({"status":"open"})),
        ]
    );
    marker(phase, "complete");
}
