# Linux GTK field layout

## Phase 8G decision, December 30, 2026

Replace field-offset 0.3.6 with 0.3.8. The Cargo index marks 0.3.6 and 0.3.7 yanked. The available 0.3.8 requires Rust 1.87. GTK 0.19.0 accepts the patch. The baseline audit reports a yank and six maintenance warnings, with no advisory classed as a vulnerability.

| Choice | Benefit | Cost |
| --- | --- | --- |
| Keep the lock | Avoid a native rebuild | Retains the last withdrawn package |
| [Update only field-offset](https://doc.rust-lang.org/cargo/commands/cargo-update.html) | Uses the compatible alignment checks and keeps GTK and Tauri fixed | Requires verifying the changed layout API in the actual Linux stack |
| Replace the GTK integration | Allows a broader dependency refresh | Changes native window, tray and WebKit behavior beyond this issue |

Use the precise patch through GTK's existing re-export. The [FieldOffset API](https://docs.rs/field-offset/latest/field_offset/struct.FieldOffset.html) requires aligned references for shared and mutable access. GTK's [template binding](https://docs.gtk.org/gtk3/func.widget_class_bind_template_child.html) connects a named interface child to an instance field. The Rust derive computes that field offset during class setup. Ordinary tray success alone cannot verify this path.

## Verification contract

Use a test-only GTK composite widget in the existing isolated X11 and Wayland processes. Compare safe offsets with [Rust's layout calculation](https://doc.rust-lang.org/std/mem/macro.offset_of.html), verify alignment and mutate an aligned value without disturbing adjacent fields. Check the template slots before [initializing the widget](https://docs.gtk.org/gtk3/method.Widget.init_template.html). Use two named labels to verify [GTK child identity](https://docs.gtk.org/gtk3/method.Widget.get_template_child.html), independent updates, parentage and release. Require a separate completion record per display. Preserve fatal GTK criticals, private bus isolation, process deadlines and all ten previous checks.

Compare four server and four desktop targets with and without test dependencies. Check removal of the rustc_version build edge separately from removal of any package. Repeat the unfiltered audit, guarded regressions and desktop package verification. Keep production attachment and shared caps off. No new client surface or permission changes the [W3C name, role and value requirements](https://www.w3.org/WAI/WCAG21/Understanding/name-role-value). A fixture exercising label identity does not establish assistive technology support.

## Implementation and local evidence

The lock change replaces one version and its checksum and removes the field-offset build dependency on rustc_version. The downloaded SHA-256 `ad8997c5852f91b33ca373ba3682ce7bb3f17e42f92b801a138cd9ecec0b596c` matches the registry and lock. derive_more-impl 2.1.1 and embed-resource 3.0.9 still use rustc_version 0.4.1. No new dependency was needed.

Compared the original lock at `38e9741` with lock blob `a8a63acfef7491d9c60d0c0e0474e8b9cdf4f08d`. Normal/build and test-inclusive package and feature inventories changed only the version of field-offset on the Linux GNU x64 and ARM64 desktops. Windows MSVC and Apple Silicon desktop graphs, both x64 Windows server toolchains and both Linux musl server graphs were unchanged.

The [layout fixture](../../clients/desktop/src-tauri/src/desktop_display_tests/layout.rs) uses GTK's public re-export to compare a padded record and the actual widget's two fields with the standard library. An aligned write must leave both neighbors intact. The [GTK template](../../clients/desktop/src-tauri/src/desktop_display_tests/layout.ui) binds two labels. The fixture checks object and parent identity, changes one label, verifies the other and the separator, then verifies that weak references expire. It runs after GTK initialization and before the existing WebKit and tray journey. This is dedicated test coverage of a GTK binding path. Production code and permissions are unchanged.

The [display runner](../../docker/desktop-bus/display.py) checks the per-display layout file and successful child completion. The [host verifier](../../scripts/testing-memory/desktop-bus.mjs) requires all twelve stages once in order. The initial Windows memory sampler returned a CIM error before launching tooling. A new guarded attempt passed all nine harness tests. Linux x64 session `749222a5-a40f-4088-b387-c7506583eb07` compiled field-offset 0.3.8 and passed both layout stages and the ten prior desktop checks. The 56-file digest was `207d25ec35fdbb61626285399d00189a3a48f087d955bce19db2669fcb8fb89c`. The container was removed. The prior AppIndicator deprecation warning remains. Windows desktop passed five tests and strict Clippy.
