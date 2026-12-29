# Linux I/O safety

## Phase 8A decision, December 29, 2026

Start from `42694ed`. The [dependency review](RUST_DEPENDENCY_ROADMAP.md) identified two unsoundness warnings in the locked workspace. The existing server passed an owned pipe end to Tokio and read GeoIP entries in memory. That evidence establishes dependency use without establishing descriptor reuse or an extended-attribute query at runtime.

| Option | Benefit | Cost |
| --- | --- | --- |
| [Tokio 1.53.3](https://rustsec.org/advisories/RUSTSEC-2026-0386.html) and [rustix 1.1.6](https://rustsec.org/advisories/RUSTSEC-2026-0486) | First patched versions above the current locks, with less dependency churn | Misses the later short-read readiness fix for pipes |
| [Tokio 1.55.1](https://github.com/tokio-rs/tokio/releases) and rustix 1.1.7 | Includes the pipe correction in Tokio 1.55.0 and the current patch fixes | Requires newer Mio and libc, increasing rebuild scope |
| Checked [pipe receiver](https://docs.rs/tokio/latest/tokio/net/unix/pipe/struct.Receiver.html) | Consumes the owned read descriptor and checks pipe type and readable access, with no new unsafe registration | Performs descriptor checks before launch |
| Disable [tar 0.4.46 extended attributes](https://docs.rs/crate/tar/0.4.46/features) | Removes an unused filesystem dependency from in-memory GeoIP extraction | Future filesystem unpacking would need an explicit metadata policy |

Use the second version pair, checked receiver and reduced tar features together. Preserve the existing sealed policy and nonblocking close-on-exec pipe. The child still inherits only the intended bootstrap descriptors. Keep the complete 40-byte acknowledgment under one five-second deadline. Reject incomplete or invalid evidence and drop the reader on cancellation. Keep wire format, nonce and architecture validation, filesystem enforcement and process cleanup unchanged.

## Locked dependencies

The workspace now requires Tokio 1.55.1 or a compatible newer 1.x release. The lock selects Tokio 1.55.1, rustix 1.1.7, Mio 1.2.6 and libc 0.2.192. Tokio uses windows-link 0.101.0 in place of its windows-sys dependency and no longer enables parking_lot through its full feature. The downloaded archives of all five changed or added packages matched their lockfile SHA-256 values. Fourteen unrelated Windows dependency selections proposed during resolution were restored. No exceptions or local patches were added.

Compared unique package and feature rows from `cargo tree --locked --offline -e normal,build --prefix none --format "{p} {f}"` with each package and target selected explicitly. Counts include host build dependencies. Multiple feature sets for a crate can produce separate rows.

| Package and targets | Before | After |
| --- | --- | --- |
| Server Windows x64 MSVC and GNU | 568 and 571 | 569 and 572 |
| Server Linux musl x64 and ARM64 | 572 and 571 | 570 and 569 |
| Desktop Windows x64 MSVC and macOS ARM64 | 317 and 319 | 318 and 319 |
| Desktop Linux GNU x64 and ARM64 | 420 each | 420 each |

Both musl server graphs dropped xattr, rustix and linux-raw-sys. The lock no longer contains xattr. Both GNU Linux desktop graphs retain patched rustix. Target graphs do not establish runtime behavior on those platforms.

## Verification contract

Astra identified that the previous pipe tests wrote all available bytes before reading. Demonstrate actual consumption of an initial fragment, then complete or abandon the pending read. Confirm reader closure while the writer remains owned. Check fresh pipe operation, invalid acknowledgments, partial EOF, descriptor flags and timeout.

Add valid-checksum parent and absolute paths, hard links and metadata extensions to the [GeoIP archive](../../server/src/workers/geoip_updater/archive.rs) tests alongside valid city data. Require these cases and the existing bounds, duplicate and corruption checks by name on both hosted architectures.

Compare [resolved features](https://doc.rust-lang.org/stable/cargo/reference/features.html) for server and desktop separately. Verify the remaining desktop rustix consumers with the [isolated Linux D-Bus suite](DESKTOP_DBUS_SECURITY.md). Repeat the [Phase 7 gates](../ci/RUST_SERVER_QUALITY.md) under the same resource budgets. Preserve zero unfiltered vulnerabilities and open Dependabot alerts. Require removal of both I/O warnings with no new warnings or suppressions. Production playback attachment and caps stay disabled.
