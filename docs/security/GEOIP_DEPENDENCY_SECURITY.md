# GeoIP dependency security and resilient updates

## Phase 8A archive regression, December 29, 2026

The [Linux I/O update](LINUX_IO_SAFETY.md) disables tar's default xattr feature for the workspace. The updater still reads a single regular City database into memory and never restores filesystem attributes. Test archives use raw names with valid checksums so parent and absolute paths reach the reader. Each disallowed entry accompanies a valid City member. The whole refresh must refuse paths outside the archive, hard links and local or global PAX headers. Retain the existing byte, entry, corruption and duplicate checks. Both Linux architectures now require each archive test by exact name.

## Decision, December 28, 2026

Phase 3 follows the [JSON, URL and TLS update](RUST_JSON_URL_TLS.md). At `dad19e7`, only the server owns maxminddb 0.28.1. The unfiltered workspace lock reports six RustSec vulnerabilities, including [RUSTSEC-2026-0712](https://rustsec.org/advisories/RUSTSEC-2026-0712.html). The separate compression fixture does not use the reader.

| Option | Benefit | Cost or limitation |
| --- | --- | --- |
| Minimum 0.31 fix | Bounds expansion during decoding | Misses subsequent [reader and verification improvements](https://github.com/oschwald/maxminddb-rust/blob/main/CHANGELOG.md). |
| Current 0.35.0 with an owned byte buffer and ArcSwap | Bounded decoding, structural checks before publication, old readers retain a consistent snapshot | Verification consumes CPU and scratch memory. Old and new snapshots can coexist. |
| Memory mapping or another service | Could reduce copying for some workloads | Introduces lifetime, concurrent file modification or network trust issues. The existing process already uses owned buffers. |

Use 0.35.0, verified in the published Cargo archive with Rust minimum 1.77. Drop the unused mmap feature. Preserve safe string decoding, offline public-IP lookups, the existing optional license-key configuration, classification rules, consent, household boundaries and graceful operation without a database. W3C browser and authentication contracts are unaffected.

## Review and boundaries

Astra independently identified the Windows delete-before-rename gap, the fallible second open, unbounded body and archive reads, and the difference between [structural verification](https://docs.rs/maxminddb/latest/maxminddb/struct.Reader.html#method.verify) and [typed decoding](https://docs.rs/maxminddb/latest/maxminddb/struct.LookupResult.html#method.decode). Validate candidates on startup, explicit reload and scheduled updates. Accept the City editions used by GeoLite2 and GeoIP2. Verify metadata, tree, separator and reachable records. Avoid exhaustive address enumeration. A structurally valid record can still exceed a decode budget or fail the City schema. In that case only the affected lookup returns no enrichment.

The published decoder counts up to 65,536 values and 2 MiB of string and byte data in containers, with a separate bounded allowance for schema names. Verification limits nesting to 128 and bounds tree work, offsets and section processing. These are decoder and verifier limits, not a process RSS guarantee.

- Keep the 300-second HTTPS request deadline and certificate checks. Disable referrers and allow only the documented [MaxMind download redirect](https://dev.maxmind.com/geoip/release-notes/2024-01-17-presigned-urls-for-database-downloads/) to its [R2 hostname](https://dev.maxmind.com/geoip/updating-databases/?lang=en). Never log keys, signed URLs, raw remote errors or archive paths.
- Apply [OWASP decompression limits](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) before and during reads. Limit the download to 128 MiB, the entire inflated archive to 272 MiB, regular City data to 256 MiB and archive entries to 64. These are local operating limits with headroom for City data. Count skipped and trailing bytes. Reject ambiguous database members and damaged gzip trailers. Extract no archive paths to disk.
- Admit one writer per service without waiting. Move bounded preparation off the async worker. Retain the writer permit during blocking work. Stage a unique create-new file in the server-controlled destination directory, sync and close it, and prepare a verified reader. Cancellation during preparation must never publish late.
- Use one [same-directory replacement](https://doc.rust-lang.org/std/fs/fn.rename.html) on both Windows and Linux, immediately followed by publishing the prepared reader. Preserve the original on any failed preparation or rename. Clean only the owned temporary file. In-flight readers finish with their original snapshot. Filesystem rename and ArcSwap each have their own visibility point. This does not promise power-loss durability or coordination with independent external writers.

## Acceptance

Compare unfiltered Cargo audits using the same advisory revision, reach at most five entries with no new findings, check the exact lock delta and verify GitHub alerts after publication. Exercise known IPv4 and IPv6 data from the [official MaxMind test repository](https://github.com/maxmind/MaxMind-DB), malformed files, resource boundaries, archive completion, writer exclusion, cancellation, failed rename, restart and retained readers. Run guarded Windows and isolated Linux checks with the existing memory, deadline and cleanup controls. Keep tests offline with respect to licensed data and use no real account key. Record failures, resource use, remaining risks and next work. No release.

## Resolved graph and audit

The scoped `cargo update -p maxminddb --precise 0.35.0` changed one package version and checksum. Its log and memmap2 edges disappeared. No other version moved. The all-target, all-feature inverse tree shows only the server owning maxminddb. The registry archive SHA-256 matched the lockfile and the standalone compression lock stayed unchanged.

Cargo Audit 0.22.2 used revision `488409539a41dad06af92ce9b896740d80d25e19` (1,698 advisories), with no ignores, platform or severity filters. The vulnerability count fell from six to five, removing only RUSTSEC-2026-0712. The 13 unmaintained, four unsound and four yanked warning identities were unchanged. Both audits exit 1. Remaining findings are libsqlite3-sys 0.30.1, quinn-proto 0.11.18 (two), quinn-udp 0.5.14 and zbus 5.16.0.

## Operational limits

Astra reviewed the implementation and identified no blocker. [Qualification](../ci/GEOIP_QUALIFICATION.md) covers dropping a prepared candidate and keeping the writer permit through blocking work. It does not interrupt a live scheduler or authenticate to MaxMind. The archive contract accepts regular files and directories in the expected tar layout. Extended and link headers are refused. A changed storage hostname or archive layout needs explicit review. A handled update failure logs a warning and returns to the existing scheduler. A completed task alone cannot establish successful database replacement.

## Publication

GitHub verified signed implementation `ef8c027` on main. Its published `Cargo.lock` blob `f45f7b5976b6884dca94c5ab7818f48cc8717a3c` matched the local lock. GitHub reported zero open Dependabot alerts. The five remaining unfiltered RustSec entries are tracked separately. No open pull request or Dependabot branch was available for local testing or rebasing. No release was created.
