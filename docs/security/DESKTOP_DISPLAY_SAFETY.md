# Linux desktop display safety

## Phase 8B decision, December 29, 2026

Starting from `33f3c41`, [RustSec's tao advisory](https://rustsec.org/advisories/RUSTSEC-2026-0717.html) covers unchecked X11 display pointers. [The glib advisory](https://rustsec.org/advisories/RUSTSEC-2024-0429.html) covers a mutable output in the string variant iterator. Both appear in the desktop lock. A failed GTK startup and a failed X11 handle request after startup are distinct cases.

| Option | Benefit | Cost |
| --- | --- | --- |
| Update the runtime within the old GTK family | Smaller rebuild, patched tao | Trial resolution chose Tauri 2.12.7 with glib 0.18.5 still present |
| Add independent patched crates | Easy to declare | Old transitive copies can remain and native library links can conflict |
| Upgrade the desktop stack together | Removes both affected families from the lock and exercises one set of native bindings | Requires plugin, tray, packaging and JavaScript compatibility checks |

Use the third option. Align [Tauri 2.13.1](https://v2.tauri.app/release/tauri/v2.13.1/), [runtime-wry 2.14](https://docs.rs/crate/tauri-runtime-wry/latest/source/Cargo.toml.orig), tao 0.38, [GTK 0.19](https://docs.rs/crate/gtk/latest), glib 0.22, WebKit bindings 3, [tray-icon 0.27](https://github.com/tauri-apps/tray-icon/releases) and [dialog 2.9](https://docs.rs/crate/tauri-plugin-dialog/latest/source/Cargo.toml.orig). Keep [GTK 3 and system WebKitGTK 4.1](https://tauri.app/start/prerequisites/), the AppIndicator backend and the existing capability list. Align the [JavaScript API](https://v2.tauri.app/develop/updating-dependencies/) and [CLI](https://tauri.app/release/tauri-cli/v2.13.1/) with the runtime. Cargo initially selected cargo-platform 0.3.5, which requires Rust 1.97. Lock compatible 0.3.3 for the existing Rust 1.96 image. Compare the server graphs before and after and check the entire lock without audit exemptions.

## Startup and verification

On Linux, check [GTK initialization](https://docs.rs/gtk/latest/src/gtk/rt.rs.html) on the main thread before entering tao. Report a fixed, nonzero startup refusal if no display opens. Never print a launch URL or try to select a different backend. Keep normal toolkit choice, single-instance handling and tray commands. Outside Linux, retain the existing launch behavior.

Astra identified that the [private D-Bus suite](DESKTOP_DBUS_SECURITY.md) skips the shell and window. Preserve those six checks. Add clean-process checks for missing and unreachable displays, plus a private Xvfb session and [Weston nested on the virtual display](https://manpages.debian.org/trixie/weston/weston.1.en.html). Force one [GDK backend](https://docs.gtk.org/gtk3/running.html) at a time only in the fixture. Observe the actual handle, string iteration, window, event loop, tray registration and menu action. Keep the existing sandbox, compiler, runtime and cleanup limits. No host display, credentials, network service or production test command is needed.

The initial headless compositor had no keyboard seat. Both page and tray interactions completed despite GDK critical diagnostics. Provide Weston with the virtual Xvfb seat and force software compositing. Remove DISPLAY and XAUTHORITY from the Wayland client and require a Wayland handle. Run each graphical test with fatal GLib critical errors. The existing [AppIndicator deprecation](https://github.com/tauri-apps/tray-icon/issues/260) is a native system library diagnostic. Keep it visible. Evaluate [linux-ksni](https://v2.tauri.app/release/tauri/v2.13.0/) independently because that backend changes Linux click handling and tray behavior when a session bus is unavailable.

Check Windows Rust and WebView2, Linux on both server architectures, and desktop bundles on Ubuntu, Windows and macOS. Retain the existing web keyboard and zoom checks. [Visible focus](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible) remains necessary for keyboard navigation. A synthetic tray selection alone cannot establish assistive technology behavior. Keep production viewer enforcement and playback attachment off.

## Implementation

The Linux [entry point](../../clients/desktop/src-tauri/src/main.rs) performs the display check. A successful call stays on the same thread through Tauri startup. Linux tests add the already resolved raw-window-handle as a development dependency. The desktop manifest drops the unused direct duskcue-types and Tokio dependencies. The runtime still uses Tokio through Tauri. The web client uses API 2.13.0 and the desktop build uses CLI 2.13.1. [Packaging](../../.github/workflows/client-packaging.yml) fails if a desktop build rewrites a dependency lock.

| Boundary | Required observation |
| --- | --- |
| No display | The actual binary with no display and with an unreachable X11 address exits with code 1 and only the fixed error. A sentinel launch argument must stay out of both output streams |
| GTK and tao | Separate fresh processes report Xlib and Wayland handles. Temporarily withholding the private Xvfb authority copy after a successful open must yield an unavailable handle. Restoring it must permit a fresh open. The Wayland process has no X11 display |
| glib | The same processes exercise forward, reverse, indexed and last iteration on a string variant with non-ASCII values |
| WebKit | A fixture-only loopback document changes title only after the existing app_info command returns Duskcue. No test IPC command or broader capability is installed |
| Tray | A private [watcher](https://specifications.freedesktop.org/status-notifier-item/latest/status-notifier-watcher.html) observes registration. Verify [D-Bus](https://dbus.freedesktop.org/doc/dbus-specification.html) ownership against the running process, exercise Server Status through the exported menu, require the exact settings and status events, then exit via Quit |

Use the [desktop session](../../docker/desktop-bus/session.py) and [display checks](../../docker/desktop-bus/display.py) with the [Rust fixture](../../clients/desktop/src-tauri/src/desktop_display_tests.rs). Tests run in a disposable home. A missing, extra, reordered or repeated output marker, missing child completion, memory failure or dirty exit invalidates the result. Preserve the 105-second inner timeout and the 120-second supervised runtime limit.

Locked feature comparisons covered Windows MSVC and GNU plus Linux musl x64 and ARM64 for the server. The only change in each is [pkg-config](https://docs.rs/crate/pkg-config/latest) 0.3.33 to 0.3.34, required by system-deps 9.0.1. The desktop graphs for Windows MSVC, Apple Silicon and Linux GNU x64 and ARM64 select tao 0.38.0. Both Linux graphs select GTK 0.19.0, glib 0.22.11 and WebKit bindings 3.1.0. The lock contains no older copies of those four crates.
