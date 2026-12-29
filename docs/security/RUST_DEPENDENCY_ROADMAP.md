# Rust dependency follow-up

## Phase 7 review, December 29, 2026

Preserve the [Phase 6](SQLITE_MIGRATION_SECURITY.md) unfiltered baseline while restoring the server quality gates. Treat audit categories separately. An unsoundness warning merits source and platform review even when the vulnerability count is zero. Version requirements below describe upstream fixes. Each change needs a locked build, tests and fresh audit.

| Priority | Evidence | Proposed work and tradeoff |
| --- | --- | --- |
| 1. Linux I/O | [Tokio 1.52.3](https://rustsec.org/advisories/RUSTSEC-2026-0386.html) and [rustix 1.1.4](https://rustsec.org/advisories/RUSTSEC-2026-0486) | Qualify Tokio 1.53.3 or later with the owned descriptor in `sandbox/descriptors.rs`. Review rustix 1.1.6 or later alongside [xattr](https://docs.rs/crate/xattr/latest). Check descriptor lifetime, cancellation, filesystem metadata and both Linux bootstrap architectures. These changes affect multiple callers. Keep them isolated from lint repairs. |
| 2. Desktop | [glib 0.18.5](https://rustsec.org/advisories/RUSTSEC-2024-0429.html) and [tao 0.35.3](https://rustsec.org/advisories/RUSTSEC-2026-0717.html) | Resolve glib 0.20.0 or later and tao 0.37.2 or later through compatible [Tauri runtime](https://docs.rs/crate/tauri-runtime-wry/latest/source/Cargo.toml.orig), GTK, WebKit, plugins and tray versions. A coordinated change costs a wider rebuild and avoids conflicting native bindings. Exercise display absence, X11, Wayland, D-Bus, keyring and packaging. |
| 3. Compiler compatibility | [proc-macro-error2 2.0.1](https://rustsec.org/advisories/RUSTSEC-2026-0173) arrives through validator_derive 0.20.0 | Cargo's [future incompatibility report](https://doc.rust-lang.org/stable/cargo/commands/cargo-report-future-incompatibilities.html) identifies E0365, a private `proc_macro` re-export. No patched release is listed. Prefer a [validator](https://github.com/Keats/validator) upgrade that drops the macro dependency. A replacement requires comparing request validation, invalid payloads and API errors. Avoid local registry edits and lint exceptions. |

## Maintenance queue

Review the remaining unmaintained packages by their direct callers in the locked Linux graph. A blanket lockfile refresh would make regression attribution harder.

| Packages | Owning change and regression check |
| --- | --- |
| proc-macro-error | Resolve through glib-macros and gtk3-macros alongside the desktop change. Verify GTK initialization. |
| unic-char-range, unic-char-property, unic-common, unic-ucd-ident, unic-ucd-version | Trace through urlpattern and tauri-utils. Check desktop URL and navigation rules. |
| rustybuzz, ttf-parser | Check text shaping, glyph selection and font fallback with usvg, fontdb and ab_glyph. |
| zvariant, zvariant_derive, zbus_names | Requalify [D-Bus](DESKTOP_DBUS_SECURITY.md), message decoding and foreground activation. |
| chrono | Check SQLx, serialized timestamps, scheduling, daylight saving transitions and EPG handling. |

The baseline audit lists async-executor 1.14.0, field-offset 0.3.6, owned_ttf_parser 0.25.1 and pin-project-lite 0.2.17 as yanked. [Cargo retains locked versions](https://doc.rust-lang.org/cargo/commands/cargo-yank.html). Recheck registry status before each replacement and qualify updates with the owning component. A yank alone does not establish vulnerability or runtime reachability.

Pair async-executor with zbus, field-offset with GTK and owned_ttf_parser with ab_glyph. Treat pin-project-lite separately because async crates across the graph depend on it. Confirm cancellation, I/O and shutdown behavior. The initial and post-change audits both report the same four yanks. A separate concern about tauri-plugin-single-instance 2.4.2 did not reproduce in the active registry index or either audit.
