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

## Packaging and server checks

All three desktop jobs built and verified debug packages against the [signed implementation](https://github.com/cloudbyday90/Duskcue/commit/8595df72935f5a530fa63991584c8a6b6fcbf613). The [Debian package](https://github.com/cloudbyday90/Duskcue/actions/runs/52787501457/job/163391886536), [Windows NSIS installer](https://github.com/cloudbyday90/Duskcue/actions/runs/52787501457/job/163391886752) and [macOS app](https://github.com/cloudbyday90/Duskcue/actions/runs/52787501457/job/163391886699) all passed bundle and packaged lock checks. GTK runtime coverage applies to Linux x64. The ARM64 desktop evidence covers dependency resolution only. No installer distribution, release signing or notarization was attempted.

The [combined packaging workflow](https://github.com/cloudbyday90/Duskcue/actions/runs/52787501457) failed in two separate mobile jobs. [iOS metadata](https://github.com/cloudbyday90/Duskcue/actions/runs/52787501457/job/163391886289) passed Info.plist and failed at the plutil check of icon JSON. [Android](https://github.com/cloudbyday90/Duskcue/actions/runs/52787501457/job/163391886911) passed 169 tests and failed the relay header and pipelining test with a double completion in rawFetch. Both issues match [Phase 8E](ASYNC_EXECUTOR.md#hosted-packaging). The mobile tree, SDK selection script and workflow are unchanged from `0e0b980`.

The Windows all-target check found zero future-incompatible dependencies. Both strict server Clippy configurations passed. The library passed 1,048 tests with 18 ignored and the separate migration run passed all 23 tests. Tooling passed 63 tests with two Linux-only skips. The PostgreSQL and TCP SSE test emitted exactly one successful result for guard identity `44ef2be8`, including authenticated admission, no-store and retained cleanup.

## Playback regression evidence

The first Windows run (`c7a693be`) passed commands and configuration, then reported a deadline in the [retention suite](../../server/tests/playback_retention.rs) after the household cleanup backlog passed and before the ownership fault group completed. The [fault checks](../../server/tests/support/retention_ownership.rs) contain multiple deadlines. The log does not identify the exact wait or cause. PostgreSQL cleanup succeeded with no OOM kill. Keep this result visible. If it recurs, add stage names to the timeout errors before changing any test or deadline.

The complete Windows repeat (`8a32183f`) passed all 23 tests across twelve groups under the same limits. These included the ownership and pruning faults, long-running viewer renewal, HLS delivery, root shutdown and Stop. Both attempts used the same inputs and confirmed database cleanup.

The [shared web tests](https://github.com/cloudbyday90/Duskcue/actions/runs/52787501424/job/163391887992) passed 582 tests with no Svelte errors or warnings. [Windows WebView2](https://github.com/cloudbyday90/Duskcue/actions/runs/52787501424/job/163391888387), [runtime image smoke](https://github.com/cloudbyday90/Duskcue/actions/runs/52787501354) and [copyright compliance](https://github.com/cloudbyday90/Duskcue/actions/runs/52787501487) passed.

The [browser job](https://github.com/cloudbyday90/Duskcue/actions/runs/52787501424/job/163401958167) reported 174 passes, one flaky test and a separate static pass. All three caption cases and the other required media cases passed without retries. The [HLS seek test](../../clients/web/tests/e2e/playback-annotations.spec.ts) expected 500 ms and recorded 800 ms on the first attempt. Its retry passed. Investigate the slider value at key dispatch during active playback before changing the position assertion. The web client was unchanged.

Verified the hosted archive lengths and SHA-256 digests against GitHub's artifact metadata. Each archive matched `8595df7` and the 929-file Windows source digest `0d299a5924bc823931f000769b8aa2d2ce16c96ae5b14319080cf5e18d5f136d`. Both Linux server jobs passed strict Clippy, the seven overlay and five pinning checks, playback, progressive HTTP and cleanup.

| Server target | Cases passed | Archive SHA-256 |
| --- | ---: | --- |
| [Linux x64](https://github.com/cloudbyday90/Duskcue/actions/runs/52787501424/job/163391888135) | 88 | `fa81a2cb100d3cf9227ed62bfd17cd0c7fb320e8a0a1fa72bba98b22ce15a31f` |
| [Linux ARM64](https://github.com/cloudbyday90/Duskcue/actions/runs/52787501424/job/163391887510) | 87 | `f5ad3e9b88a992c93b68ca91f66f9e3e7b7e253ce0b7a26a6bce82fe233b41f3` |

## Decision and remaining work

Keep field-offset 0.3.8. The baseline, candidate and closing unfiltered audits used 1,712 RustSec advisories at `3231c6234257742c4c9db43aa07cf9eaad7f9279`. The last yank disappeared. All six maintenance warnings remained and the vulnerability count stayed at zero. GitHub reported zero open Dependabot alerts, no open pull requests and no Dependabot branches.

Keep production playback attachment and shared caps off. No release was created. See [artifact cleanup](../operations/DEVELOPMENT_STORAGE.md#december-30-rust-phase-8g-maintenance) and the [Phase 8H SVG recommendation](RUST_DEPENDENCY_ROADMAP.md#phase-8g-dependency-results-and-phase-8h-recommendation).
